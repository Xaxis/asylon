// Decisions by consent at the edge (lib/consent.ts): when a round passes under the charter's
// sections 4 and 15, what may follow a round that did not, how a proposal and a response are read,
// and what their hashes cover.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { canonical } from "@asylon/model/canonical";
import {
  type ChainRound,
  mayFollow,
  needed,
  outcomeWords,
  paragraphs,
  parseProposal,
  parseResponse,
  proposalRecord,
  type Response,
  responseRecord,
  roundState,
  ruleWords,
  tally,
  tidy,
  voteOpen,
} from "../lib/consent.ts";

const decision = { kind: "decision", protected: false } as const;
const amendment = { kind: "amendment", protected: false } as const;
const guarded = { kind: "amendment", protected: true } as const;
const vote = { kind: "vote", protected: false } as const;
const many = (r: Response, n: number): Response[] => Array.from({ length: n }, () => r);
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

test("a decision needs more than half the roll to answer and no objection", () => {
  assert.equal(needed(decision, 6), 4);
  assert.equal(needed(decision, 7), 4);
  // Three of six is half, not more than half: silence is not consent.
  assert.equal(tally(decision, 6, many("consent", 3)).outcome, "too-few");
  assert.equal(tally(decision, 6, many("consent", 4)).outcome, "adopted");
  // One objection stops it however many consent.
  const t = tally(decision, 6, [...many("consent", 5), "object"]);
  assert.equal(t.outcome, "objected");
  assert.deepEqual(
    { answered: t.answered, consents: t.consents, objections: t.objections, roll: t.roll },
    { answered: 6, consents: 5, objections: 1, roll: 6 },
  );
  // An objection counts even when too few answered.
  assert.equal(tally(decision, 9, ["object"]).outcome, "objected");
  assert.equal(tally(decision, 0, []).outcome, "too-few");
});

test("an amendment needs no objection and 75 percent of the whole roll, 90 for the protected sections", () => {
  assert.equal(needed(amendment, 8), 6);
  assert.equal(needed(amendment, 10), 8);
  assert.equal(needed(guarded, 10), 9);
  assert.equal(tally(amendment, 8, many("consent", 5)).outcome, "too-few");
  assert.equal(tally(amendment, 8, many("consent", 6)).outcome, "adopted");
  assert.equal(tally(guarded, 10, many("consent", 8)).outcome, "too-few");
  assert.equal(tally(guarded, 10, many("consent", 9)).outcome, "adopted");
  assert.equal(tally(amendment, 8, [...many("consent", 7), "object"]).outcome, "objected");
});

test("a vote needs 75 percent of the whole roll to say yes, not of those who voted", () => {
  assert.equal(needed(vote, 4), 3);
  assert.equal(tally(vote, 4, many("yes", 3)).outcome, "adopted");
  // Two yes and nothing else is every vote cast, and still short of three of four.
  assert.equal(tally(vote, 4, many("yes", 2)).outcome, "rejected");
  assert.equal(tally(vote, 4, [...many("yes", 2), "no"]).outcome, "rejected");
  assert.equal(tally(vote, 0, []).outcome, "rejected");
});

test("the rule and the outcome are said with the round's own numbers", () => {
  assert.match(ruleWords(decision, 7), /4 of 7\. Silence is not consent\./);
  assert.match(ruleWords(guarded, 10), /90 percent of the whole roll consents: 9 of 10/);
  assert.match(ruleWords(vote, 4), /3 of 4, however many vote/);
  assert.equal(
    outcomeWords(decision, tally(decision, 5, [...many("consent", 2), "object", "object"])),
    "Not adopted: 4 of the 5 members on the roll answered, and two members objected. A revised proposal can answer the objections.",
  );
  assert.equal(
    outcomeWords(decision, tally(decision, 5, many("consent", 3))),
    "Adopted by consent: 3 of the 5 members on the roll answered, 3 consented and no one objected.",
  );
  assert.match(
    outcomeWords(vote, tally(vote, 4, many("yes", 2))),
    /2 of 4 said yes, and 75 percent of the roll \(3\)/,
  );
});

test("a revised proposal follows a round that closed without being adopted, and keeps its kind", () => {
  const objected: ChainRound = { kind: "decision", outcome: "objected" };
  assert.deepEqual(mayFollow("decision", [objected]), { ok: true });
  assert.deepEqual(mayFollow("decision", [{ kind: "decision", outcome: "too-few" }]), { ok: true });
  assert.deepEqual(mayFollow("decision", [{ kind: "decision", outcome: "withdrawn" }]), {
    ok: true,
  });
  const refused = (r: ReturnType<typeof mayFollow>) => (r.ok ? "" : r.message);
  assert.match(refused(mayFollow("decision", [{ kind: "decision", outcome: null }])), /still open/);
  assert.match(
    refused(mayFollow("decision", [{ kind: "decision", outcome: "adopted" }])),
    /was adopted/,
  );
  assert.equal(mayFollow("amendment", [objected]).ok, false);
  assert.equal(mayFollow("decision", []).ok, false);
});

test("a vote follows only two objected rounds of a decision, and ends its chain", () => {
  const objected: ChainRound = { kind: "decision", outcome: "objected" };
  assert.equal(voteOpen([objected]), false);
  // A round that was withdrawn or found too few answers is not a round where consent failed.
  assert.equal(voteOpen([objected, { kind: "decision", outcome: "too-few" }]), false);
  assert.equal(voteOpen([objected, { kind: "decision", outcome: "withdrawn" }, objected]), true);
  assert.equal(voteOpen([objected, objected]), true);
  assert.equal(
    voteOpen([
      { kind: "amendment", outcome: "objected" },
      { kind: "amendment", outcome: "objected" },
    ]),
    false,
  );
  const after = [objected, objected, { kind: "vote", outcome: "rejected" } as ChainRound];
  assert.equal(mayFollow("decision", after).ok, false);
  assert.equal(voteOpen(after), false);
});

test("a proposal is read at the edge and refused, never repaired", () => {
  const good = {
    kind: "decision",
    title: "Adopt the charter, version 3",
    body: "The founding circle adopts the charter as published in the Register, version 3.\r\n\r\n\r\nIt binds from today.  ",
    reasons: "Phase 1 asks for the charter to be adopted before anyone pledges capital.",
    days: "7",
  };
  const p = parseProposal(form(good));
  assert.ok(p.ok);
  assert.equal(
    p.proposal.body,
    "The founding circle adopts the charter as published in the Register, version 3.\n\nIt binds from today.",
  );
  assert.equal(p.proposal.follows, null);
  assert.equal(p.proposal.protected, false);
  const refused = (fields: Record<string, string>) => {
    const r = parseProposal(form({ ...good, ...fields }));
    assert.equal(r.ok, false);
    return r.ok ? "" : r.message;
  };
  assert.match(refused({ title: "Hi" }), /at least 5/);
  assert.match(refused({ days: "2" }), /from 3 to 60 days/);
  assert.match(
    refused({ kind: "amendment", days: "14" }),
    /at least 30 days \(charter section 15\)/,
  );
  assert.match(refused({ protected: "on" }), /Only an amendment/);
  assert.match(refused({ kind: "vote" }), /A vote follows/);
  assert.match(refused({ kind: "poll" }), /Choose a decision/);
  assert.match(refused({ reasons: "Because." }), /reasons needs at least 20/);
  const amend = parseProposal(
    form({ ...good, kind: "amendment", days: "30", protected: "on", follows: "4" }),
  );
  assert.ok(amend.ok);
  assert.equal(amend.proposal.protected, true);
  assert.equal(amend.proposal.follows, 4);
});

test("a decision may carry spend terms, read as the checker reads them; an amendment never", () => {
  const good = {
    kind: "decision",
    title: "Pay the survey deposit",
    body: "The circle pays the surveyor's deposit from the practice treasury on signet.",
    reasons: "The survey is the first step the parcel plan names, and it is a practice spend.",
    days: "7",
  };
  // A Taproot payee (BIP 341, the generator as its internal key) and a BIP 173 test vector.
  const taproot = "tb1pmfr3p9j00pfxjh0zmgp99y8zftmd3s5pmedqhyptwy6lm87hf5ssk79hv2";
  const wpkh = "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx";
  const p = parseProposal(
    form({
      ...good,
      terms: `  pay 40,000 sats to ${taproot.toUpperCase()}.\r\n\nPay 1_500 sat to ${wpkh}\nfee at most 900 sats  `,
    }),
  );
  assert.ok(p.ok);
  assert.equal(
    p.proposal.terms,
    `Pay 40000 sats to ${taproot}\nPay 1500 sats to ${wpkh}\nFee at most 900 sats`,
  );
  const none = parseProposal(form({ ...good, terms: " \n " }));
  assert.ok(none.ok);
  assert.equal(none.proposal.terms, null);
  const refused = (fields: Record<string, string>) => {
    const r = parseProposal(form({ ...good, ...fields }));
    assert.equal(r.ok, false);
    return r.ok ? "" : r.message;
  };
  assert.match(
    refused({ terms: `Pay 1 sat to ${taproot}` }),
    /^The spend terms: The terms need a fee cap/,
  );
  assert.match(
    refused({
      terms: "Pay 1 sat to bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4\nFee at most 1 sat",
    }),
    /Line 1: .* is a mainnet address/,
  );
  assert.match(refused({ terms: "Send it all\nFee at most 1 sat" }), /Line 1 is not a term/);
  assert.match(
    refused({ kind: "amendment", days: "30", terms: "Fee at most 1 sat" }),
    /An amendment moves no money/,
  );
});

test("an objection needs a reason, consent and a vote carry none", () => {
  assert.deepEqual(
    parseResponse("decision", form({ response: "consent", reason: "ignored text here" })),
    {
      ok: true,
      response: "consent",
      reason: null,
    },
  );
  const short = parseResponse("decision", form({ response: "object", reason: "No." }));
  assert.equal(short.ok, false);
  const why = "It spends the founding fund before the lawyer has approved it in writing.";
  assert.deepEqual(parseResponse("amendment", form({ response: "object", reason: ` ${why} ` })), {
    ok: true,
    response: "object",
    reason: why,
  });
  assert.equal(parseResponse("decision", form({ response: "yes" })).ok, false);
  assert.equal(parseResponse("vote", form({ response: "object", reason: why })).ok, false);
  assert.deepEqual(parseResponse("vote", form({ response: "no" })), {
    ok: true,
    response: "no",
    reason: null,
  });
});

test("a proposal's and a response's hash cover every field, in canonical JSON", () => {
  const p = {
    kind: "decision",
    title: "T title",
    body: "B".repeat(20),
    reasons: "R".repeat(20),
    protected: false,
    follows: null,
    terms: null,
  } as const;
  const a = canonical(proposalRecord(3, p));
  assert.equal(
    a,
    `{"body":"${"B".repeat(20)}","follows":null,"kind":"decision","protected":false,"reasons":"${"R".repeat(20)}","round":3,"terms_sha256":null,"title":"T title"}`,
  );
  assert.notEqual(canonical(proposalRecord(4, p)), a);
  assert.notEqual(canonical(proposalRecord(3, { ...p, body: `${p.body}.` })), a);
  // Terms enter by the hash the checker shows a signer, so the public record can name it.
  const terms = "Fee at most 500 sats";
  const withTerms = proposalRecord(3, { ...p, terms });
  assert.equal(withTerms.terms_sha256, createHash("sha256").update(terms).digest("hex"));
  assert.notEqual(canonical(withTerms), a);
  const salt = "ab".repeat(32);
  const h = createHash("sha256")
    .update(canonical(responseRecord(3, "object", "why it harms the purpose", salt)))
    .digest("hex");
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.notEqual(
    h,
    createHash("sha256")
      .update(canonical(responseRecord(3, "object", "why it harms the purpose.", salt)))
      .digest("hex"),
  );
});

test("text is kept tidy and shown in paragraphs", () => {
  assert.equal(tidy("a  \r\nb\r\n\r\n\r\n\r\nc "), "a\nb\n\nc");
  assert.deepEqual(paragraphs("one\nline\n\ntwo"), ["one\nline", "two"]);
});

test("a round is open until its close, then due until it is counted", () => {
  const closes = new Date("2026-12-10T00:00:00Z");
  assert.equal(
    roundState({ closed_at: null, closes_at: closes }, new Date("2026-12-09T23:59:59Z")),
    "open",
  );
  assert.equal(roundState({ closed_at: null, closes_at: closes }, closes), "due");
  assert.equal(roundState({ closed_at: closes, closes_at: closes }, closes), "closed");
});

test("the roll and the rules match the charter the portal cites", () => {
  const charter = readFileSync(new URL("../../agreements/charter/v3.md", import.meta.url), "utf8");
  assert.match(charter, /a proposal passes when no member of the circle has a reasoned objection/);
  assert.match(
    charter,
    /When consent cannot be reached after two meetings, a 75 percent vote of full members decides/,
  );
  assert.match(
    charter,
    /open for comment for 30 days\. It is adopted by consent of\s+the general circle and 75 percent of full members/,
  );
  assert.match(charter, /need 90 percent of full members/);
});
