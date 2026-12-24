// The links into the spend checker: a decision's terms, or a whole spend, carried in the fragment.
// What a link writes, the checker reads back exactly; anything malformed reads as nothing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkLink, fromLink, spendLink } from "../lib/terms-link.ts";

const TERMS = "Pay 40,000 sats to tb1qexample\nFee at most 2,000 sats";
const fragment = (link: string) => link.slice(link.indexOf("#"));

test("a decision's link carries its proposal and terms in the fragment only", () => {
  const link = checkLink(12, TERMS);
  assert.match(link, /^\/treasury\/check#/);
  assert.deepEqual(fromLink(fragment(link)), { proposal: 12, terms: TERMS });
});

test("a spend's link carries the descriptors, terms and PSBT, and no proposal", () => {
  const spend = { descriptors: "wsh(a)\nwsh(b)", terms: TERMS, psbt: "cHNidP8BAH0CAAAAA+==" };
  const link = spendLink(spend);
  assert.match(link, /^\/treasury\/check#/);
  assert.deepEqual(fromLink(fragment(link)), { proposal: null, ...spend });
});

test("a link that is malformed or half there reads as nothing", () => {
  assert.equal(fromLink(""), null);
  assert.equal(fromLink("#proposal=0&terms=x"), null);
  assert.equal(fromLink("#proposal=12"), null);
  assert.equal(
    fromLink(`#${new URLSearchParams({ proposal: "1", terms: "x".repeat(5001) })}`),
    null,
  );
  // A spend needs all three: terms with only descriptors, or only a PSBT, fill nothing in.
  assert.equal(fromLink(`#${new URLSearchParams({ terms: TERMS, descriptors: "wsh(a)" })}`), null);
  assert.equal(fromLink(`#${new URLSearchParams({ terms: TERMS, psbt: "cHNidP8=" })}`), null);
});
