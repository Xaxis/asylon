// How the portal reads a Bitcoin signature, and what it records with each one. An identity key is a
// single-key native segwit (P2WPKH) address, the type every common signer can sign for. Verifiers
// diverged when BIP-322 changed in 2026, so each record names the signature's form and the verifier
// that read it, and test/bip322.test.ts runs the BIP's own vectors against that verifier
// (research/bitcoin-contracts.md, sections 1.6 and 2.1).
import { canonicalSignature, decodeAddress } from "@orangecheck/bip322";

/** The verifier pinned in site/package.json. A test fails if the two ever differ. */
export const VERIFIER = "@orangecheck/bip322 1.3.0";

/** BIP-322 simple with the Complete BIP's `smp` prefix, simple without it, or the older BIP-137. */
export type SignatureFormat = "simple-prefixed" | "simple" | "legacy";

/** Whether an address can be an identity key: one key, native segwit, on any network. */
export function isIdentityAddress(address: string): boolean {
  return decodeAddress(address)?.type === "p2wpkh";
}

/**
 * The form of a signature, read as the verifier reads it for a single-key segwit address: after an
 * `smp` prefix it is simple; with none, 65 bytes is BIP-137 and anything else simple. Null for a
 * value that does not decode, or a variant the verifier refuses (full, proof of funds).
 */
export function signatureFormat(signature: string): SignatureFormat | null {
  const canonical = canonicalSignature(signature);
  if (canonical === null) return null;
  if (signature.startsWith("smp")) return "simple-prefixed";
  return atob(canonical).length === 65 ? "legacy" : "simple";
}
