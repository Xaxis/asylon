import "server-only";
import { verifySignature } from "@orangecheck/bip322";
import { signatureFormat, VERIFIER } from "@/lib/signature";
import { sha256 } from "./crypto";
import type { Sql } from "./sql";

/** A text's signature by one of the member's proven keys, as a form sends it. */
export interface KeySignature {
  address: string;
  signature: string;
}

/**
 * The key part of a form: nothing, or an address with its signature. `without` says how to go on
 * without a key, in the words of the form it is on.
 */
export function keyFromForm(
  form: FormData,
  without: string,
): { ok: true; key: KeySignature | null } | { ok: false; message: string } {
  const address = String(form.get("key_address") ?? "").trim();
  const signature = String(form.get("key_signature") ?? "").trim();
  if (signature && !address) return { ok: false, message: "Choose which key made the signature." };
  if (!address) return { ok: true, key: null };
  if (!signature) return { ok: false, message: `Paste the signature your wallet made, ${without}` };
  return { ok: true, key: { address, signature } };
}

/**
 * Inside the transaction that writes what was signed: the address is one of the member's proven keys
 * and not revoked (held for share, so it cannot be revoked before the write commits), and the
 * signature is that key's BIP-322 signature over exactly `text`. The caller builds `text` itself,
 * from what it is about to write, never from the form.
 */
export async function checkKeySignature(
  tx: Sql,
  memberId: string,
  key: KeySignature,
  text: string,
): Promise<"ok" | "not_your_key" | "bad_signature"> {
  const [k] = await tx`
    select 1 from asylon.keys
     where member_id = ${memberId} and address = ${key.address} and revoked_at is null
     for share`;
  if (!k) return "not_your_key";
  try {
    return verifySignature(key.address, text, key.signature) ? "ok" : "bad_signature";
  } catch {
    return "bad_signature";
  }
}

export const NOT_YOUR_KEY = "That address isn't one of your proven keys.";

/**
 * What a signed record adds on the ledger, beside the record's own fields: the key, the signature,
 * its form and the verifier that read it, and the signed text's SHA-256. The text itself stays with
 * the member, in their receipt.
 */
export function signedFields(key: KeySignature, text: string) {
  return {
    key_address: key.address,
    key_signature: key.signature,
    signature_format: signatureFormat(key.signature),
    statement_sha256: sha256(text),
    verifier: VERIFIER,
  };
}
