import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { SIGNED_IN_COOKIE, SIGNED_IN_SCRIPT, signedInCookie } from "../lib/signed-in.ts";

/** What the head script leaves on the document for a browser holding these cookies. */
function marked(cookie: string): boolean {
  const documentElement = { dataset: {} as Record<string, string> };
  runInNewContext(SIGNED_IN_SCRIPT, { document: { cookie, documentElement } });
  return "signedIn" in documentElement.dataset;
}

test("the head script marks a browser that holds the mark, among its other cookies, and no other", () => {
  assert.equal(marked(`${SIGNED_IN_COOKIE}=1`), true);
  assert.equal(marked(`asylon-theme=dark; ${SIGNED_IN_COOKIE}=1; other=2`), true);
  assert.equal(marked(""), false);
  // A cleared mark, or a cookie whose name only ends the same way, is a visitor.
  assert.equal(marked(`${SIGNED_IN_COOKIE}=`), false);
  assert.equal(marked(`x${SIGNED_IN_COOKIE}=1`), false);
  assert.equal(marked(`${SIGNED_IN_COOKIE}=10`), false);
});

test("the mark is readable by the page and replaceable as a __Host- cookie, and zero clears it", () => {
  const set = signedInCookie(3600);
  assert.match(set, new RegExp(`^${SIGNED_IN_COOKIE}=1;`));
  // A __Host- cookie is only stored, or replaced, when it is Secure on path / with no domain.
  for (const c of [set, signedInCookie(0)]) {
    assert.match(c, /; Path=\/;/);
    assert.match(c, /; Secure;/);
    assert.doesNotMatch(c, /Domain=/i);
    // The page's own script reads it: it holds no identity, the session cookie stays HttpOnly.
    assert.doesNotMatch(c, /HttpOnly/i);
  }
  assert.match(signedInCookie(0), new RegExp(`^${SIGNED_IN_COOKIE}=; .*Max-Age=0;`));
});
