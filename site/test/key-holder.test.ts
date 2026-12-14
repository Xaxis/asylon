// Who holds a key (site/server/oc/key-holder.ts): the issuer is the one KEY-HOLDER section 5 names,
// report never refuses, enforce refuses what orangecheck's judge refuses and reads a fault as unread,
// off reads nothing, and a log line never holds the address.
import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeAddress } from "@orangecheck/bip322";
import { type KeyHolderRule, type KeyHolderRuleLine, ruledJudge } from "@orangecheck/keys/rule";
import {
  holderFrom,
  type JudgeFor,
  KEY_HOLDER_ISSUER,
  KEY_HOLDER_RULE,
  type KeySurface,
  keyHolder,
  type NotCounted,
  notCountedMessage,
} from "../server/oc/key-holder.ts";

const held = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4";

/** orangecheck's ruledJudge over an inner judge that answers `reason`, logging into `lines`. */
function judging(
  inner: (a: string) => Promise<unknown>,
  lines: KeyHolderRuleLine[],
  budgetMs = 1000,
): JudgeFor {
  return async (rule: KeyHolderRule, surface: KeySurface) =>
    ruledJudge(rule, inner, { budgetMs, surface, log: (l) => lines.push(l) });
}
const refusing = (reason: string) => async () => ({ accept: false, reason });

test("the issuer is the mainnet single-key address KEY-HOLDER section 5 names, and enforce waits", () => {
  assert.equal(KEY_HOLDER_ISSUER, "bc1qc65dc34e2dregjugefw4xzw9n4jgqm38hcetjx");
  const d = decodeAddress(KEY_HOLDER_ISSUER);
  assert.equal(d?.type, "p2wpkh");
  assert.equal(d?.network, "mainnet");
  // Enforce is agreed with orangecheck once real records are timed; until then report.
  assert.equal(KEY_HOLDER_RULE, "report");
});

test("each verdict maps to what Asylon does: a key orangecheck held is its, unread is never final", () => {
  assert.deepEqual(holderFrom({ accept: true, reason: "unbound" }), { counts: true });
  assert.deepEqual(holderFrom({ accept: true, reason: "user_born", read: "partial" }), {
    counts: true,
  });
  const why = (reason: string) =>
    (holderFrom({ accept: false, reason }) as { why: NotCounted }).why;
  assert.equal(why("unread"), "unread");
  assert.equal(why("orangecheck_held"), "orangecheck_held");
  assert.equal(why("before_takeover"), "orangecheck_held");
  assert.equal(why("retired"), "retired");
  assert.equal(why("unresolved"), "refused");
  assert.equal(why("bad_evidence"), "refused");
});

test("off reads nothing", async () => {
  let asked = 0;
  const judgeFor: JudgeFor = async () => {
    asked++;
    return async () => ({ accept: false, reason: "orangecheck_held" });
  };
  assert.deepEqual(await keyHolder("key_proof", held, { rule: "off", judgeFor }), { counts: true });
  assert.equal(asked, 0);
});

test("report refuses nothing and logs the verdict's kind; enforce refuses it", async () => {
  const lines: KeyHolderRuleLine[] = [];
  const judgeFor = judging(refusing("orangecheck_held"), lines);
  assert.deepEqual(await keyHolder("pledge", held, { rule: "report", judgeFor }), { counts: true });
  assert.deepEqual(await keyHolder("ballot", held, { rule: "enforce", judgeFor }), {
    counts: false,
    why: "orangecheck_held",
  });
  assert.deepEqual(
    lines.map((l) => [l.surface, l.rule, l.key_holder]),
    [
      ["pledge", "report", "refused"],
      ["ballot", "enforce", "refused"],
    ],
  );
  // Each line names why the key was refused (keys 0.10), so report mode shows what enforce would do.
  assert.deepEqual(
    lines.map((l) => l.refusals),
    [["orangecheck_held"], ["orangecheck_held"]],
  );
  // A line carries how long the read took, never whose key it was.
  for (const l of lines) {
    assert.equal(typeof l.judge_ms, "number");
    assert.ok(!JSON.stringify(l).includes(held));
  }
});

test("a judge that throws, cannot be built or runs past its budget is unread under enforce, and passes under report", async () => {
  const lines: KeyHolderRuleLine[] = [];
  const throwing: JudgeFor = async () => {
    throw new Error("relay down");
  };
  const missing: JudgeFor = async () => undefined;
  const slow = judging(
    () => new Promise((r) => setTimeout(() => r({ accept: true, reason: "unbound" }), 200)),
    lines,
    20,
  );
  for (const judgeFor of [throwing, missing, slow]) {
    assert.deepEqual(await keyHolder("agreement", held, { rule: "enforce", judgeFor }), {
      counts: false,
      why: "unread",
    });
    assert.deepEqual(await keyHolder("agreement", held, { rule: "report", judgeFor }), {
      counts: true,
    });
  }
  assert.ok(lines.every((l) => l.timed_out));
});

test("orangecheck's own judge, built as the site builds it, takes an address that can have no record without reading", async () => {
  // Only a mainnet single-key address can be bound, so a test network one is plain Bitcoin with no
  // relay asked: this runs the real host judge with the real issuer, offline.
  const testnet = "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx";
  const started = Date.now();
  assert.deepEqual(await keyHolder("key_proof", testnet, { rule: "enforce" }), { counts: true });
  assert.ok(Date.now() - started < 1000);
});

test("a member is told why, and what to do next; a ballot always says it counts", () => {
  const whys: NotCounted[] = ["unread", "orangecheck_held", "retired", "refused"];
  for (const why of whys) {
    assert.match(notCountedMessage(why, "ballot"), /It counts without the signature/);
    assert.match(notCountedMessage(why, "pledge"), /without a key/);
    assert.match(notCountedMessage(why, "agreement"), /without a key/);
  }
  assert.match(notCountedMessage("unread", "key_proof"), /Try again in a few minutes/);
  assert.match(notCountedMessage("orangecheck_held", "key_proof"), /take it over on ochk\.app/);
});
