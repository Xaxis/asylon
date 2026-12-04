// A key proof as an OC Attest attestation (github.com/orangecheck/oc-attest-protocol, SPEC.md). The
// message's seven core lines are the protocol's own, word for word; Asylon adds two signed
// extensions: `aud`, the site's origin, and `scope`, a random reference made for this one proof.
// The member keeps the attestation and may show it to anyone, so it names no member number: only
// Asylon's own record ties the reference to a member, and that record's salted fingerprint is
// sealed into the ledger and timestamped, so the tie cannot be moved later. The result is
// content-addressed (its id is the SHA-256 of the message) and anyone can check it offline with the
// open @orangecheck/sdk. It is never published. Pure, so a test can build exactly what the server
// stores. Server side only (node:crypto).
import { createHash } from "node:crypto";
import { decodeAddress } from "@orangecheck/bip322";
import { buildCanonicalMessage } from "@orangecheck/sdk/canonical";

/** The verifier pinned in site/package.json. A test fails if the two ever differ. */
export const ATTEST_VERIFIER = "@orangecheck/sdk 1.29.0";

/** How long a message the server built stays signable. It is accepted once. */
export const ATTEST_TTL_MINUTES = 60;

export interface KeyAttestationInput {
  address: string;
  /** The random reference the scope line carries. */
  ref: string;
  /** The site's origin, such as https://asylon.space: the attestation's `aud`. */
  origin: string;
  nonce: string;
  /** UTC, whole seconds: see attestTime. */
  issuedAt: string;
}

/** The scope line's value. */
export const attestScope = (ref: string) => `asylon key proof ${ref}`;

/** A time as the attestation writes it: UTC, whole seconds. */
export const attestTime = (at: Date) => `${at.toISOString().slice(0, 19)}Z`;

/**
 * The attestation text a member signs, ending in one LF. Throws for an address the protocol cannot
 * carry: it knows mainnet, testnet and signet only, so a regtest address has no attestation.
 */
export function keyAttestation({ address, ref, origin, nonce, issuedAt }: KeyAttestationInput) {
  const network = decodeAddress(address)?.network;
  if (network !== "mainnet" && network !== "testnet") {
    throw new Error("an attestation carries a mainnet or test network address only");
  }
  return buildCanonicalMessage(
    { address, identities: [] },
    {
      aud: origin,
      scope: attestScope(ref),
      network: network === "testnet" ? "testnet" : undefined,
    },
    { nonce, issuedAt },
  );
}

/** Whether a stored key proof is an OC Attest attestation, not the earlier Asylon challenge. */
export const isAttestation = (text: string) => text.startsWith("orangecheck\n");

/** An attestation's id: the lowercase hex SHA-256 of its text (SPEC §3). */
export const attestationId = (text: string) =>
  createHash("sha256").update(text, "utf8").digest("hex");
