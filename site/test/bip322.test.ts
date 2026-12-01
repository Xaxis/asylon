// The BIP's own test vectors, run against the verifier the portal pins, so an upgrade that reads a
// signature differently fails here before it reaches a member. The two files are copied unchanged
// from bitcoin/bips at commit 99ece780c80af963cfd22eb23a46d3756f1d3a59 (BIP-322 version 2.1.0),
// bip-0322/basic-test-vectors.json and bip-0322/generated-test-vectors.json, licensed CC0.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { addressFromPrivateKey, verifySignature } from "@orangecheck/bip322";
import { isIdentityAddress, signatureFormat, VERIFIER } from "../lib/signature.ts";

type Signed = { message: string; address: string; type: string; bip322_signatures: string[] };
type Refused = { description: string; message: string; address: string; signature: string };
type Vectors = { simple: Signed[]; full?: Signed[]; proof_of_funds?: Signed[]; error: Refused[] };
const read = (name: string): Vectors =>
  JSON.parse(readFileSync(new URL(`bip322/${name}`, import.meta.url), "utf8"));
const files = [read("basic-test-vectors.json"), read("generated-test-vectors.json")];
const simple = files.flatMap((f) => f.simple);
const identity = simple.filter((v) => v.type === "p2wpkh");

test("the verifier the records name is the one pinned and installed", () => {
  const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
  const pinned = json("../package.json").dependencies["@orangecheck/bip322"];
  const installed = json("../node_modules/@orangecheck/bip322/package.json").version;
  assert.equal(VERIFIER, `@orangecheck/bip322 ${pinned}`);
  assert.equal(installed, pinned);
});

test("every identity-address signature in the vectors verifies, with or without its prefix", () => {
  assert.ok(identity.length >= 3, "the vectors hold simple P2WPKH signatures");
  for (const v of identity)
    for (const sig of v.bip322_signatures) {
      assert.ok(sig.startsWith("smp"), "the Complete BIP prefixes every simple signature");
      assert.ok(verifySignature(v.address, v.message, sig), `${v.address} "${v.message}"`);
      assert.equal(signatureFormat(sig), "simple-prefixed");
      // Signers made before the BIP was finalized give the same bytes with no prefix.
      const bare = sig.slice("smp".length);
      assert.ok(verifySignature(v.address, v.message, bare), `unprefixed, "${v.message}"`);
      assert.equal(signatureFormat(bare), "simple");
      assert.ok(!verifySignature(v.address, `${v.message}.`, sig), "another message");
    }
});

test("every signature the BIP says must fail is refused", () => {
  const refused = files.flatMap((f) => f.error);
  assert.ok(refused.length >= 30);
  for (const v of refused)
    assert.ok(!verifySignature(v.address, v.message, v.signature), v.description);
});

test("full and proof-of-funds signatures are refused, and have no format to record", () => {
  const other = files.flatMap((f) => [...(f.full ?? []), ...(f.proof_of_funds ?? [])]);
  assert.ok(
    other.some((v) => v.type === "p2wpkh"),
    "including one for an identity address",
  );
  for (const v of other)
    for (const sig of v.bip322_signatures) {
      assert.ok(!verifySignature(v.address, v.message, sig), `${v.type} "${v.message}"`);
      assert.equal(signatureFormat(sig), null);
    }
});

test("only a single-key native segwit address can be an identity key", () => {
  const types = new Map(
    files.flatMap((f) => [...f.simple, ...(f.full ?? [])]).map((v) => [v.type, v.address]),
  );
  for (const t of ["p2pkh", "p2sh-p2wpkh", "p2tr", "p2wsh-multisig-2of2"])
    assert.ok(types.has(t) && !isIdentityAddress(types.get(t) as string), t);
  assert.ok(isIdentityAddress(types.get("p2wpkh") as string));
  assert.ok(
    isIdentityAddress(addressFromPrivateKey(new Uint8Array(32).fill(7), "p2wpkh", "testnet")),
  );
});

test("a 65-byte signature with no prefix is read as the older BIP-137 form", () => {
  assert.equal(
    signatureFormat(btoa(String.fromCharCode(...new Uint8Array(65).fill(31)))),
    "legacy",
  );
  assert.equal(signatureFormat(""), null);
});
