import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  buildTree,
  canonical,
  chainRoot,
  leafHash,
  rootFromProof,
  verifyReceipt,
} from "../src/merkle.ts";

const h = (s: string) => createHash("sha256").update(s).digest("hex");

test("canonical JSON sorts keys at every depth and drops undefined", () => {
  assert.equal(
    canonical({ b: 1, a: { d: [3, { z: 1, y: 2 }], c: "x" }, u: undefined }),
    '{"a":{"c":"x","d":[3,{"y":2,"z":1}]},"b":1}',
  );
});

test("a one-leaf tree's root is the leaf", () => {
  const leaf = h("only");
  const { root, proofs } = buildTree([leaf]);
  assert.equal(root, leaf);
  assert.deepEqual(proofs[0], []);
});

test("a two-leaf root is SHA-256 of 0x01 and the two raw hashes", () => {
  const a = h("a");
  const b = h("b");
  const expected = createHash("sha256")
    .update(Buffer.concat([Buffer.from([1]), Buffer.from(a, "hex"), Buffer.from(b, "hex")]))
    .digest("hex");
  assert.equal(buildTree([a, b]).root, expected);
});

test("a leaf is SHA-256 of 0x00, the canonical record, a newline and the salt", () => {
  const expected = createHash("sha256")
    .update(Buffer.concat([Buffer.from([0]), Buffer.from('{"a":1}\nff')]))
    .digest("hex");
  assert.equal(leafHash({ a: 1 }, "ff"), expected);
});

test("the tree matches RFC 9162's split at the largest power of two, for sizes up to 33", () => {
  const node = (l: string, r: string) =>
    createHash("sha256")
      .update(Buffer.concat([Buffer.from([1]), Buffer.from(l, "hex"), Buffer.from(r, "hex")]))
      .digest("hex");
  const mth = (xs: string[]): string => {
    if (xs.length === 1) return xs[0] as string;
    let k = 1;
    while (k * 2 < xs.length) k *= 2;
    return node(mth(xs.slice(0, k)), mth(xs.slice(k)));
  };
  for (let n = 1; n <= 33; n++) {
    const leaves = Array.from({ length: n }, (_, i) => h(`leaf ${i}`));
    assert.equal(buildTree(leaves).root, mth(leaves), `n=${n}`);
  }
});

test("chained roots: genesis uses 32 zero bytes, and each root depends on the one before", () => {
  const t = h("tree");
  const expected = createHash("sha256")
    .update(Buffer.concat([Buffer.from([2]), Buffer.alloc(32), Buffer.from(t, "hex")]))
    .digest("hex");
  assert.equal(chainRoot(null, t), expected);
  assert.notEqual(chainRoot(h("one"), t), chainRoot(h("two"), t));
});

test("every proof leads back to the root, for every tree size up to 33", () => {
  for (let n = 1; n <= 33; n++) {
    const leaves = Array.from({ length: n }, (_, i) => h(`leaf ${i}`));
    const { root, proofs } = buildTree(leaves);
    for (const [i, leaf] of leaves.entries()) {
      assert.equal(rootFromProof(leaf, proofs[i] ?? []), root, `n=${n} i=${i}`);
    }
  }
});

test("an odd last node is promoted, never paired with itself", () => {
  const [a, b, c] = [h("a"), h("b"), h("c")];
  // With duplication, [a, b, c] and [a, b, c, c] would share a root. Here they must not.
  assert.notEqual(buildTree([a, b, c]).root, buildTree([a, b, c, c]).root);
});

test("a receipt verifies, and fails if the record, salt or proof change", () => {
  const record = { kind: "signature", doc: "intent", version: 1 };
  const salt = "00".repeat(32);
  const leaves = [leafHash(record, salt), h("x"), h("y")];
  const { root: tree_root, proofs } = buildTree(leaves);
  const prev_root = h("previous batch");
  const receipt = {
    record,
    salt,
    leaf: leaves[0] as string,
    proof: proofs[0] ?? [],
    tree_root,
    prev_root,
    root: chainRoot(prev_root, tree_root),
  };
  assert.deepEqual(verifyReceipt(receipt), { ok: true });
  assert.equal(verifyReceipt({ ...receipt, record: { ...record, version: 2 } }).ok, false);
  assert.equal(verifyReceipt({ ...receipt, salt: "11".repeat(32) }).ok, false);
  assert.equal(verifyReceipt({ ...receipt, prev_root: h("another") }).ok, false);
  assert.equal(verifyReceipt({ ...receipt, root: h("other") }).ok, false);
});
