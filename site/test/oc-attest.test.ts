// Key proofs as OC Attest attestations (lib/attest.ts): the text is the protocol's canonical form,
// carries Asylon's two extensions and no member number, and a signature counts only over exactly
// that text, by that address's key.
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { addressFromPrivateKey, signMessage } from "@orangecheck/bip322";
import {
  createAttestationEnvelope,
  isCanonicalAttestation,
  readMessageValue,
} from "@orangecheck/sdk/canonical";
import { parseCanonicalMessage, signatureIsValid } from "@orangecheck/sdk/verify";
import {
  ATTEST_VERIFIER,
  attestationId,
  attestScope,
  attestTime,
  isAttestation,
  keyAttestation,
} from "../lib/attest.ts";

const key = randomBytes(32);
const address = addressFromPrivateKey(key, "p2wpkh");
const input = {
  address,
  ref: "0123456789abcdef01234567",
  origin: "https://asylon.space",
  nonce: "00112233445566778899aabbccddeeff",
  issuedAt: "2026-12-05T12:00:00Z",
};

test("the verifier the records name is the one pinned and installed", () => {
  const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
  const pinned = json("../package.json").dependencies["@orangecheck/sdk"];
  const installed = json("../node_modules/@orangecheck/sdk/package.json").version;
  assert.equal(ATTEST_VERIFIER, `@orangecheck/sdk ${pinned}`);
  assert.equal(installed, pinned);
});

test("the text is the protocol's canonical form with aud and scope, and no member number", () => {
  const text = keyAttestation(input);
  assert.equal(
    text,
    [
      "orangecheck",
      "identities: ",
      `address: ${address}`,
      "purpose: portable reputation attestation (non-custodial)",
      "nonce: 00112233445566778899aabbccddeeff",
      "issued_at: 2026-12-05T12:00:00Z",
      "ack: I attest control of this address and bind it to my identities.",
      "aud: https://asylon.space",
      "scope: asylon key proof 0123456789abcdef01234567",
      "",
    ].join("\n"),
  );
  assert.ok(isCanonicalAttestation(text));
  assert.ok(isAttestation(text));
  assert.ok(!isAttestation("Asylon key proof\nI control this Bitcoin address"));
  const parsed = parseCanonicalMessage(text);
  assert.equal(parsed.core.address, address);
  assert.equal(parsed.network, "mainnet");
  assert.equal(parsed.bond, undefined, "no bond line, so no stake is claimed");
  assert.equal(readMessageValue(text, "scope"), attestScope(input.ref));
  assert.equal(attestationId(text), createHash("sha256").update(text).digest("hex"));
  assert.equal(attestTime(new Date("2026-12-05T12:00:00.987Z")), "2026-12-05T12:00:00Z");
});

test("a test network address says so, and a regtest one has no attestation", () => {
  const tb = addressFromPrivateKey(key, "p2wpkh", "testnet");
  const text = keyAttestation({ ...input, address: tb });
  assert.equal(readMessageValue(text, "network"), "testnet");
  assert.ok(isCanonicalAttestation(text));
  const rt = addressFromPrivateKey(key, "p2wpkh", "regtest");
  assert.throws(() => keyAttestation({ ...input, address: rt }), /mainnet or test network/);
});

test("a signature counts over exactly that text, by that address's key", async () => {
  const text = keyAttestation(input);
  const sig = signMessage(address, text, key);
  assert.ok(await signatureIsValid({ addr: address, msg: text, sig }));
  // A wallet that trims the text signs it without the final LF; the protocol accepts that (§4.1).
  const trimmed = signMessage(address, text.slice(0, -1), key);
  assert.ok(await signatureIsValid({ addr: address, msg: text, sig: trimmed }));
  // Another reference, another site, or another key: refused.
  const other = keyAttestation({ ...input, ref: "ffffffffffffffffffffffff" });
  assert.ok(!(await signatureIsValid({ addr: address, msg: other, sig })));
  const elsewhere = keyAttestation({ ...input, origin: "https://example.com" });
  assert.ok(!(await signatureIsValid({ addr: address, msg: elsewhere, sig })));
  const stranger = randomBytes(32);
  const theirs = addressFromPrivateKey(stranger, "p2wpkh");
  const theirText = keyAttestation({ ...input, address: theirs });
  assert.ok(!(await signatureIsValid({ addr: theirs, msg: theirText, sig })));
  assert.ok(
    !(await signatureIsValid({
      addr: theirs,
      msg: theirText,
      sig: signMessage(address, theirText, key),
    })),
    "a key that is not the address's",
  );
});

test("the envelope a member downloads carries the text and signature unchanged", async () => {
  const text = keyAttestation(input);
  const sig = signMessage(address, text, key);
  const env = await createAttestationEnvelope(text, sig, "bip322", address, []);
  assert.equal(env.attestation_id, attestationId(text));
  assert.equal(env.message, text);
  assert.equal(Buffer.from(env.message_b64url, "base64url").toString("utf8"), text);
  assert.equal(env.issued_at, input.issuedAt);
  assert.ok(await signatureIsValid({ addr: env.address, msg: env.message, sig: env.signature }));
});
