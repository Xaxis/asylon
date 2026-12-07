"use server";

import { randomBytes } from "node:crypto";
import { decodeAddress, normalizeAddress } from "@orangecheck/bip322";
import { signatureIsValid } from "@orangecheck/sdk/verify";
import { revalidatePath } from "next/cache";
import { type ActionState, done, failed } from "@/lib/action";
import {
  ATTEST_TTL_MINUTES,
  ATTEST_VERIFIER,
  attestationId,
  attestTime,
  keyAttestation,
} from "@/lib/attest";
import { isIdentityAddress, signatureFormat } from "@/lib/signature";
import { audit } from "@/server/audit";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { env } from "@/server/env";
import { appendEntry } from "@/server/ledger";
import { newId } from "@/server/members";
import { keyHolder, notCountedMessage } from "@/server/oc/key-holder";

/** What "Get the message" answers: the attestation to sign, or why there is none. */
export type DraftState =
  | { ok: true; id: string; address: string; text: string; at: number }
  | { ok: false; message: string; at: number }
  | null;

const refuse = (message: string): DraftState => ({ ok: false, message, at: Date.now() });

/** Unsigned messages one member may hold at once. */
const PENDING_CAP = 10;

/**
 * Step one of a key proof: the server writes the OC Attest attestation for the address and keeps it
 * for an hour. The member signs that text; proveKey checks the signature over the stored copy.
 */
export async function prepareKey(_prev: DraftState, form: FormData): Promise<DraftState> {
  const viewer = await requireViewer();
  const address = normalizeAddress(String(form.get("address") ?? "").trim());
  const decoded = address ? decodeAddress(address) : null;
  if (!address || !decoded) return refuse("That isn't a Bitcoin address this page can read.");
  if (!isIdentityAddress(address))
    return refuse(
      "Use a native segwit address, one that starts bc1q. Every common signer can sign for that type.",
    );
  // A test network key proves nothing about real coins, so production takes mainnet only.
  const networks = process.env.VERCEL_ENV === "production" ? ["mainnet"] : ["mainnet", "testnet"];
  if (!networks.includes(decoded.network))
    return refuse("Use a mainnet address, one that starts bc1q.");
  const text = keyAttestation({
    address,
    ref: randomBytes(12).toString("hex"),
    origin: env().PUBLIC_ORIGIN,
    nonce: randomBytes(16).toString("hex"),
    issuedAt: attestTime(new Date()),
  });
  const id = newId("ka");
  const stored = await pg().begin(async (tx) => {
    // One unsigned message per address: asking again replaces it.
    await tx`
      delete from asylon.key_attestations
       where member_id = ${viewer.memberId} and (expires_at < now() or address = ${address})`;
    const [held] = await tx<{ n: number }[]>`
      select count(*)::int as n from asylon.key_attestations where member_id = ${viewer.memberId}`;
    if ((held?.n ?? 0) >= PENDING_CAP) return false;
    await tx`
      insert into asylon.key_attestations (id, member_id, address, message, expires_at)
      values (${id}, ${viewer.memberId}, ${address}, ${text},
              now() + make_interval(mins => ${ATTEST_TTL_MINUTES}))`;
    return true;
  });
  if (!stored)
    return refuse("You have several unsigned messages. Sign one of them, or try again in an hour.");
  return { ok: true, id, address, text, at: Date.now() };
}

/** Step two: the signature over the stored attestation. A proof is accepted once. */
export async function proveKey(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = String(form.get("attestation") ?? "");
  const signature = String(form.get("signature") ?? "").trim();
  const label = String(form.get("label") ?? "")
    .trim()
    .slice(0, 60);
  const [draft] = await pg()<{ address: string; message: string }[]>`
    select address, message from asylon.key_attestations
     where id = ${id} and member_id = ${viewer.memberId} and expires_at > now()`;
  if (!draft) return failed("That message has expired or was already used. Get a new one above.");
  if (!signature) return failed("Paste the signature your wallet made.");
  // The text is the one the server wrote, so its address, aud, scope, nonce and time need no
  // reading back; signatureIsValid also takes a signature over it without its final LF.
  if (!(await signatureIsValid({ addr: draft.address, msg: draft.message, sig: signature }))) {
    return failed(
      "That signature doesn't match. Sign the message exactly as shown, with the same address, and paste the result.",
    );
  }
  const { address, message } = draft;
  const decoded = decodeAddress(address);
  if (!decoded) return failed("That isn't a Bitcoin address this page can read.");
  // Read outside the transaction: the message stays unused, so an unread key can try again.
  const holder = await keyHolder("key_proof", address);
  if (!holder.counts) return failed(notCountedMessage(holder.why, "key_proof"));
  const recorded = await pg().begin(async (tx) => {
    const used = await tx`
      delete from asylon.key_attestations where id = ${id} and member_id = ${viewer.memberId}`;
    if (!used.count) return false;
    await tx`
      insert into asylon.keys (id, member_id, address, network, label, challenge, signature)
      values (${newId("k")}, ${viewer.memberId}, ${address}, ${decoded.network}, ${label}, ${message}, ${signature})
      on conflict (member_id, address) do update
        set challenge = excluded.challenge, signature = excluded.signature, label = excluded.label,
            verified_at = now(), revoked_at = null`;
    await appendEntry(tx, {
      kind: "key",
      refId: address,
      memberId: viewer.memberId,
      record: {
        type: "key",
        member: viewer.memberId,
        address,
        network: decoded.network,
        address_type: decoded.type,
        attestation: message,
        attestation_id: attestationId(message),
        signature,
        signature_format: signatureFormat(signature),
        verifier: ATTEST_VERIFIER,
        at: new Date().toISOString(),
      },
    });
    return true;
  });
  if (!recorded) return failed("That message was already used. Get a new one above.");
  await audit({
    actor: viewer.actor,
    action: "key.proven",
    detail: { address, network: decoded.network },
  });
  revalidatePath("/members", "layout");
  return done(`Proven. ${address} is now one of your keys.`);
}

export async function revokeKey(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const address = String(form.get("address") ?? "");
  const reason = String(form.get("reason") ?? "")
    .trim()
    .slice(0, 200);
  const changed = await pg().begin(async (tx) => {
    const rows = await tx<{ id: string }[]>`
      update asylon.keys set revoked_at = now()
       where member_id = ${viewer.memberId} and address = ${address} and revoked_at is null returning id`;
    if (!rows.length) return false;
    await appendEntry(tx, {
      kind: "key_revoked",
      refId: address,
      memberId: viewer.memberId,
      record: {
        type: "key_revoked",
        member: viewer.memberId,
        address,
        reason,
        at: new Date().toISOString(),
      },
    });
    return true;
  });
  if (!changed) return failed("That key isn't active.");
  await audit({ actor: viewer.actor, action: "key.revoked", detail: { address } });
  revalidatePath("/members", "layout");
  return done(
    "Revoked. Signatures made with it before now still stand; it can't sign anything new.",
  );
}
