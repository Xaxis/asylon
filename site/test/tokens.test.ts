import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { capScopes, SCOPES, scopesFor } from "../lib/scopes.ts";
import {
  DEFAULT_DAYS,
  expiryFor,
  hashToken,
  isLive,
  looksLikeToken,
  MAX_DAYS,
  newToken,
  readBearer,
} from "../lib/tokens.ts";

const member = { steward: false, admin: false };
const steward = { steward: true, admin: false };
const admin = { steward: true, admin: true };

test("each role may hold exactly its scopes", () => {
  assert.deepEqual(scopesFor(member), ["read", "mine", "propose"]);
  assert.deepEqual(scopesFor(steward), ["read", "mine", "propose", "steward"]);
  assert.deepEqual(scopesFor(admin), ["read", "mine", "propose", "steward", "admin"]);
  // The admin is a steward even when the steward flag is missing.
  assert.deepEqual(scopesFor({ steward: false, admin: true }), [...SCOPES]);
});

test("a token's scopes are capped by its member's role", () => {
  const everything = ["read", "mine", "propose", "steward", "admin"];
  assert.deepEqual(capScopes(everything, member), ["read", "mine", "propose"]);
  assert.deepEqual(capScopes(everything, steward), ["read", "mine", "propose", "steward"]);
  assert.deepEqual(capScopes(everything, admin), everything);
  // Read is always given; unknown scopes are dropped, never kept.
  assert.deepEqual(capScopes([], member), ["read"]);
  assert.deepEqual(capScopes(["admin", "superuser", "write"], member), ["read"]);
  // A steward removed later keeps only what a member may hold, whatever the token says.
  assert.deepEqual(capScopes(["read", "steward"], member), ["read"]);
});

test("the database accepts exactly the scopes the code knows", () => {
  // The newest migration that sets the check is the one in force.
  const dir = new URL("../db/migrations/", import.meta.url);
  const sql =
    readdirSync(dir)
      .sort()
      .map((f) => readFileSync(new URL(f, dir), "utf8"))
      .filter((t) => /scopes <@ array\[/.test(t))
      .at(-1) ?? "";
  const listed = /scopes <@ array\[([^\]]*)\]/.exec(sql)?.[1] ?? "";
  const allowed = [...listed.matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
  assert.deepEqual(allowed, [...SCOPES]);
});

test("a token is stored only as its SHA-256", () => {
  const t = newToken();
  assert.ok(looksLikeToken(t), t.slice(0, 4));
  assert.equal(t.length, 47);
  const h = hashToken(t);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(h, createHash("sha256").update(t).digest("hex"));
  assert.ok(!h.includes(t.slice(4, 20)), "the hash does not carry the token");
  assert.notEqual(hashToken(newToken()), h, "two tokens never share a hash");
});

test("a token lasts 90 days by default and a year at most", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  assert.equal(expiryFor(undefined, now).toISOString(), "2027-03-01T00:00:00.000Z");
  assert.equal(DEFAULT_DAYS, 90);
  assert.equal(expiryFor(MAX_DAYS, now).toISOString(), "2027-12-01T00:00:00.000Z");
  assert.throws(() => expiryFor(366, now), RangeError);
  assert.throws(() => expiryFor(0, now), RangeError);
  assert.throws(() => expiryFor(Number.NaN, now), RangeError);
});

test("an expired or revoked token is not live", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const later = new Date("2026-12-02T00:00:00Z");
  const earlier = new Date("2026-11-30T00:00:00Z");
  assert.equal(isLive({ expires_at: later, revoked_at: null }, now), true);
  assert.equal(isLive({ expires_at: earlier, revoked_at: null }, now), false);
  assert.equal(isLive({ expires_at: now, revoked_at: null }, now), false, "ends at its moment");
  assert.equal(isLive({ expires_at: later, revoked_at: earlier }, now), false);
});

test("the Authorization header is read strictly", () => {
  const t = newToken();
  assert.deepEqual(readBearer(null), { kind: "none" });
  assert.deepEqual(readBearer(""), { kind: "none" });
  assert.deepEqual(readBearer(`Bearer ${t}`), { kind: "token", token: t });
  assert.deepEqual(readBearer(`bearer ${t}`), { kind: "token", token: t });
  assert.equal(readBearer(`Basic ${t}`).kind, "malformed");
  assert.equal(readBearer("Bearer ovk_abc").kind, "malformed");
  assert.equal(readBearer(`Bearer ${t}x`).kind, "malformed");
  assert.equal(readBearer(`Bearer ${t} extra`).kind, "malformed");
});
