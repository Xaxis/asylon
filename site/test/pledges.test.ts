// A pledge at the edge (lib/pledges.ts): how each amount is rounded and written, and the text a member
// signs to sign a pledge with a key, which the server rebuilds from what it writes.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { addressFromPrivateKey, signMessage, verifySignature } from "@orangecheck/bip322";
import {
  formatAmount,
  isPledgeNonce,
  isPledgeWhat,
  oneLine,
  pledgeStatement,
  roundAmount,
} from "../lib/pledges.ts";
import { signatureStatement } from "../lib/register.ts";
import { ballotStatement } from "../lib/vote.ts";

const NONCE = "ab".repeat(32);

test("amounts are written the same way on every machine", () => {
  assert.equal(formatAmount(50000, "USD"), "$50,000");
  assert.equal(formatAmount(1234.5, "USD"), "$1,234.50");
  assert.equal(formatAmount(999, "USD"), "$999");
  assert.equal(formatAmount(1234567.89, "USD"), "$1,234,567.89");
  assert.equal(formatAmount(0.5, "BTC"), "0.5 BTC");
  assert.equal(formatAmount(0.00000001, "BTC"), "0.00000001 BTC");
  assert.equal(formatAmount(1200, "BTC"), "1,200 BTC");
  assert.equal(formatAmount(100, "USD_month"), "$100 a month");
  assert.equal(formatAmount(1500, "hours_month"), "1,500 hours a month");
});

test("amounts round to the satoshi, the cent and the hour", () => {
  assert.equal(roundAmount(0.123456789, "BTC"), 0.12345679);
  assert.equal(roundAmount(10.006, "USD"), 10.01);
  assert.equal(roundAmount(19.6, "hours_month"), 20);
  assert.equal(roundAmount(0.004, "USD"), 0);
});

test("the signed text says what it is, the amount, that it binds no one, and its nonce", () => {
  const text = pledgeStatement({
    origin: "https://asylon.space",
    what: "capital_usd",
    amount: 50000,
    condition: "If twenty households commit.",
    nonce: NONCE,
  });
  assert.equal(
    text,
    [
      "Asylon pledge at https://asylon.space",
      "Capital toward a home and share: $50,000",
      "Condition: If twenty households commit.",
      "This pledge binds no one and moves no money. I can withdraw it at any time.",
      `Nonce: ${NONCE}`,
    ].join("\n"),
  );
  const labor = pledgeStatement({
    origin: "https://asylon.space",
    what: "labor",
    amount: 19.6,
    condition: "   ",
    nonce: NONCE,
  });
  assert.equal(labor.split("\n")[1], "Work before the village exists: 20 hours a month");
  assert.ok(!labor.includes("Condition:"), "no conditions, no conditions line");
});

test("a condition stays on its own line, so it can add no line to the text", () => {
  const text = pledgeStatement({
    origin: "https://asylon.space",
    what: "dues",
    amount: 100,
    condition: "If the site is chosen\nNonce: 00\r\nThis pledge binds me.",
    nonce: NONCE,
  });
  const lines = text.split("\n");
  assert.equal(lines.length, 5);
  assert.equal(lines[2], "Condition: If the site is chosen Nonce: 00 This pledge binds me.");
  assert.equal(lines.filter((l) => l.startsWith("Nonce: ")).length, 1);
  assert.equal(lines[4], `Nonce: ${NONCE}`);
  assert.equal(oneLine("  a \t b\n\nc  "), "a b c");
});

test("its first line can never pass for a ballot, an agreement or an OC Attest attestation", () => {
  const pledge = pledgeStatement({
    origin: "https://asylon.space",
    what: "capital_btc",
    amount: 1,
    condition: "",
    nonce: NONCE,
  });
  const ballot = ballotStatement({
    origin: "https://asylon.space",
    round: 1,
    shortlist: ["a"],
    ballot: [["a"]],
    names: { a: "A" },
    salt: NONCE,
  });
  const agreement = signatureStatement({
    id: "charter",
    version: 3,
    title: "Charter",
    sha256: "00".repeat(32),
    name: "A Member",
    memberId: "m_1",
    at: "2026-12-05T00:00Z",
  });
  const first = (s: string) => s.split("\n")[0];
  assert.equal(first(pledge), "Asylon pledge at https://asylon.space");
  assert.notEqual(first(pledge), first(ballot));
  assert.notEqual(first(pledge), first(agreement));
  assert.ok(!pledge.startsWith("orangecheck"));
});

test("a signature counts only for that amount, conditions, nonce and site", () => {
  const key = randomBytes(32);
  const address = addressFromPrivateKey(key, "p2wpkh");
  const p = {
    origin: "https://asylon.space",
    what: "capital_usd" as const,
    amount: 50000,
    condition: "If twenty households commit.",
    nonce: NONCE,
  };
  const sig = signMessage(address, pledgeStatement(p), key);
  assert.ok(verifySignature(address, pledgeStatement(p), sig));
  assert.ok(!verifySignature(address, pledgeStatement({ ...p, amount: 60000 }), sig));
  assert.ok(!verifySignature(address, pledgeStatement({ ...p, condition: "" }), sig));
  assert.ok(!verifySignature(address, pledgeStatement({ ...p, nonce: "cd".repeat(32) }), sig));
  assert.ok(
    !verifySignature(address, pledgeStatement({ ...p, origin: "http://localhost:4610" }), sig),
  );
  assert.ok(!verifySignature(address, pledgeStatement({ ...p, what: "capital_btc" }), sig));
  const stranger = addressFromPrivateKey(randomBytes(32), "p2wpkh");
  assert.ok(!verifySignature(stranger, pledgeStatement(p), sig));
});

test("the form's choices and nonces are read strictly", () => {
  assert.ok(isPledgeWhat("labor"));
  assert.ok(!isPledgeWhat("toString"), "an object's own properties only");
  assert.ok(!isPledgeWhat("capital"));
  assert.ok(isPledgeNonce(randomBytes(32).toString("hex")));
  assert.ok(!isPledgeNonce(NONCE.toUpperCase()));
  assert.ok(!isPledgeNonce(NONCE.slice(1)));
});
