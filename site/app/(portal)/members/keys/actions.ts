"use server";

import { createHash } from "node:crypto";
import { decodeAddress, normalizeAddress, verifySignature } from "@orangecheck/bip322";
import { revalidatePath } from "next/cache";
import { type ActionState, done, failed } from "@/lib/action";
import { keyChallenge } from "@/lib/register";
import { isIdentityAddress, signatureFormat, VERIFIER } from "@/lib/signature";
import { audit } from "@/server/audit";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { appendEntry } from "@/server/ledger";
import { newId } from "@/server/members";

const day = (offset: number) =>
  new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);

export async function proveKey(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const address = normalizeAddress(String(form.get("address") ?? "").trim());
  if (!address) return failed("That isn't a Bitcoin address this page can read.");
  const decoded = decodeAddress(address);
  if (!decoded) return failed("That isn't a Bitcoin address this page can read.");
  if (!isIdentityAddress(address))
    return failed(
      "Use a native segwit address, one that starts bc1q (tb1q on a test network). Every common signer can sign for that type.",
    );
  const signature = String(form.get("signature") ?? "").trim();
  if (!signature) return failed("Paste the signature your wallet made.");
  const label = String(form.get("label") ?? "")
    .trim()
    .slice(0, 60);
  // The challenge names the day; yesterday's still counts, for signing across midnight UTC.
  const challenge = [day(0), day(1)]
    .map((d) => keyChallenge(viewer.memberId, address, d))
    .find((c) => {
      try {
        return verifySignature(address, c, signature);
      } catch {
        return false;
      }
    });
  if (!challenge) {
    return failed(
      "That signature doesn't match. Sign the message exactly as shown, with the same address, and paste the result.",
    );
  }
  const id = newId("k");
  await pg().begin(async (tx) => {
    await tx`
      insert into asylon.keys (id, member_id, address, network, label, challenge, signature)
      values (${id}, ${viewer.memberId}, ${address}, ${decoded.network}, ${label}, ${challenge}, ${signature})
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
        challenge_sha256: createHash("sha256").update(challenge, "utf8").digest("hex"),
        signature,
        signature_format: signatureFormat(signature),
        verifier: VERIFIER,
        at: new Date().toISOString(),
      },
    });
  });
  await audit({
    actor: viewer.email,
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
  await audit({ actor: viewer.email, action: "key.revoked", detail: { address } });
  revalidatePath("/members", "layout");
  return done(
    "Revoked. Signatures made with it before now still stand; it can't sign anything new.",
  );
}
