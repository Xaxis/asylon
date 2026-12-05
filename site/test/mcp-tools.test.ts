import assert from "node:assert/strict";
import { test } from "node:test";
import { TOOLS, type ToolName, toolsFor } from "../lib/mcp-tools.ts";
import { capScopes } from "../lib/scopes.ts";

const id = "p_AbCdEfGhIjKlMn";
const why = "A wet, hilly valley far from any target, with cheap land and a farming town.";

/** For every tool: inputs it must accept, and inputs it must refuse. */
const CASES: Record<ToolName, { good: unknown[]; bad: unknown[] }> = {
  get_connection: { good: [{}], bad: [{ as: "admin" }, null, "x"] },
  waiting_for_me: { good: [{}], bad: [{ member: "m_other" }, null] },
  list_regions: {
    good: [
      {},
      { query: "lavalleja", country: "uy", reaches_only: true, order: "protection", limit: 5 },
    ],
    bad: [
      { limit: 0 },
      { limit: 101 },
      { limit: 2.5 },
      { country: "URY" },
      { order: "random" },
      { reaches_only: "yes" },
      { query: "x".repeat(81) },
      { sql: "drop table" },
    ],
  },
  get_region: {
    good: [{ id: "uy-lavalleja" }],
    bad: [{}, { id: "" }, { id: "../etc/passwd" }, { id: "UY-Lavalleja" }, { id: 7 }],
  },
  get_choice: { good: [{}], bad: [{ rule: "balanced" }] },
  get_settings: { good: [{}], bad: [{ key: "plan.people" }] },
  get_votes: {
    good: [{}, { round: 1 }, { round: 12 }],
    bad: [{ round: 0 }, { round: -1 }, { round: 1.5 }, { round: "1" }, { round: 1, member: "x" }],
  },
  get_source: {
    good: [{ key: "xia2022nuclearwinter" }],
    bad: [{}, { key: "Xia 2022" }, { key: "-x" }, { key: "a".repeat(81) }],
  },
  list_threats: { good: [{}, { category: "bio" }], bad: [{ category: "weather" }] },
  get_threat: { good: [{ id: "nuclear-regional-exchange" }], bad: [{}, { id: "Nuclear War" }] },
  get_roadmap: { good: [{}], bad: [{ phase: 1 }] },
  plan_village: {
    good: [
      { people: 30 },
      {
        region: "uy-lavalleja",
        people: 100,
        diet: "meat",
        overrides: { kcal_per_person_day: 2800 },
      },
    ],
    bad: [
      {},
      { people: 0 },
      { people: 501 },
      { people: 10.5 },
      { people: 10, diet: "keto" },
      { people: 10, overrides: { "Bad Id": 1 } },
      { people: 10, overrides: { kcal_per_person_day: "2800" } },
      { people: 10, overrides: { kcal_per_person_day: Number.POSITIVE_INFINITY } },
      {
        people: 10,
        overrides: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`input_${i}`, 1])),
      },
    ],
  },
  model_point: {
    good: [
      { lat: -34.4, lon: -55.2, country: "UY" },
      { lat: 0, lon: 0, country: "gh" },
    ],
    bad: [
      { lat: 91, lon: 0, country: "UY" },
      { lat: 0, lon: -181, country: "UY" },
      { lat: 0, lon: 0, country: "XX" },
      { lat: 0, lon: 0, country: "Uruguay" },
      { lat: "0", lon: 0, country: "UY" },
      { lat: 0, lon: 0 },
    ],
  },
  propose_place: {
    good: [
      { name: "Lavalleja hills", lat: -34.4, lon: -55.2, country: "UY", why },
      {
        name: "Lavalleja hills",
        lat: -34.4,
        lon: -55.2,
        country: "uy",
        why,
        sources: [{ url: "https://example.org/a", says: "Land is cheap there." }],
      },
    ],
    bad: [
      { name: "Lavalleja hills", lat: -34.4, lon: -55.2, country: "UY" },
      { name: "La", lat: -34.4, lon: -55.2, country: "UY", why },
      { name: "Lavalleja hills", lat: -34.4, lon: -55.2, country: "UY", why: "Nice." },
      { name: "Lavalleja hills", lat: -95, lon: -55.2, country: "UY", why },
      {
        name: "Lavalleja hills",
        lat: -34.4,
        lon: -55.2,
        country: "UY",
        why,
        sources: [{ url: "javascript:alert(1)", says: "Land is cheap there." }],
      },
      {
        name: "Lavalleja hills",
        lat: -34.4,
        lon: -55.2,
        country: "UY",
        why,
        sources: Array.from({ length: 11 }, () => ({
          url: "https://example.org",
          says: "Yes it is.",
        })),
      },
      { name: "Lavalleja hills", lat: -34.4, lon: -55.2, country: "UY", why, status: "featured" },
    ],
  },
  my_proposals: { good: [{}], bad: [{ member: "m_1" }] },
  withdraw_proposal: {
    good: [{ id }, { id, reason: "Changed my mind." }],
    bad: [{}, { id: "p_1" }, { id: "1 or 1=1" }, { id, reason: "x".repeat(1001) }],
  },
  list_proposals: { good: [{}, { status: "featured" }], bad: [{ status: "approved" }] },
  feature_proposal: {
    good: [{ id, reason: "Cheap land, wet hills and far from targets." }],
    bad: [{ id }, { id, reason: "ok" }, { id: "nope", reason: "Cheap land and wet hills." }],
  },
  unfeature_proposal: {
    good: [{ id, reason: "Research found a better neighbour." }],
    bad: [{ id }, { reason: "Research found a better neighbour." }],
  },
  hand_to_research: {
    good: [{ id, note: "Start with water rights and zoning." }],
    bad: [{ id }, { id, note: "go" }],
  },
  mark_scored: {
    good: [{ id, region_id: "uy-lavalleja" }],
    bad: [{ id }, { id, region_id: "Lavalleja" }, { id, region_id: "uy" }],
  },
  decline_proposal: {
    good: [{ id, reason: "Inside a missile field's footprint." }],
    bad: [
      { id, reason: "" },
      { id: "", reason: "Inside a missile field's footprint." },
    ],
  },
  save_setting: {
    good: [
      { key: "plan.people", value: 40, reason: "Start smaller while the land is bought." },
      {
        key: "location.pin",
        value: { primary: "uy-sierras", backups: ["nz-west-coast", "us-mo-ozarks"] },
        reason: "Kept as decided.",
      },
      { key: "location.ranking", value: null, reason: "Back to the research's ranking." },
    ],
    bad: [
      {},
      { key: "plan.people", value: 40 },
      { key: "plan.people", value: 40, reason: "" },
      { key: "plan.people", value: 40, reason: "x".repeat(501) },
      { key: "admin.email", value: "x", reason: "Because." },
      { key: "plan.people", value: "forty", reason: "Because." },
      { key: "plan.people", value: 40, reason: "Because.", by: "founder" },
    ],
  },
  list_applications: { good: [{}], bad: [{ status: "pending" }] },
  decide_application: {
    good: [
      {
        id: "app_AbCdEf012_-9",
        move: "approve",
        criterion: "skills",
        note: "Two seasons of market gardening.",
      },
      { id: "app_AbCdEf012_-9", move: "ask", note: "Which visit dates would suit you?" },
      {
        id: "app_AbCdEf012_-9",
        move: "decline",
        criterion: "participation",
        note: "No calls or visits yet.",
      },
    ],
    bad: [
      {},
      { id: "app_AbCdEf012_-9", move: "approve" },
      { id: "app_short", move: "ask", note: "Which visit dates would suit you?" },
      { id: "app_AbCdEf012_-9", move: "admit", note: "Welcome." },
      { id: "app_AbCdEf012_-9", move: "decline", criterion: "beliefs", note: "Not a fit." },
      { id: "app_AbCdEf012_-9", move: "ask", note: "x".repeat(2001) },
      { id: "app_AbCdEf012_-9", move: "ask", note: "Why?", as: "admin" },
    ],
  },
  read_audit_log: {
    good: [{}, { limit: 10, action: "admin.proposal_" }],
    bad: [{ limit: 0 }, { limit: 201 }, { action: "x; drop" }, { action: "ADMIN" }],
  },
};

test("every tool has input cases, and every case names a tool", () => {
  assert.deepEqual(Object.keys(CASES).sort(), TOOLS.map((t) => t.name).sort());
});

for (const t of TOOLS) {
  test(`${t.name}: accepts good input and refuses bad`, () => {
    const c = CASES[t.name];
    assert.ok(c.bad.length > 0, "at least one bad input");
    for (const g of c.good) {
      const r = t.input.safeParse(g);
      assert.ok(r.success, `${t.name} refused ${JSON.stringify(g)}: ${r.error?.message}`);
    }
    for (const b of c.bad)
      assert.equal(t.input.safeParse(b).success, false, `${t.name} accepted ${JSON.stringify(b)}`);
  });
}

test("a caller is offered only the tools its scopes allow", () => {
  const names = (scopes: Parameters<typeof toolsFor>[0]) => toolsFor(scopes).map((t) => t.name);
  const anon = names([]);
  assert.ok(anon.includes("model_point"));
  assert.ok(!anon.some((n) => ["propose_place", "list_proposals", "feature_proposal"].includes(n)));
  for (const t of toolsFor([])) assert.equal(t.scope, "public");

  const member = names(
    capScopes(["read", "propose", "steward", "admin"], { steward: false, admin: false }),
  );
  assert.ok(member.includes("propose_place") && member.includes("withdraw_proposal"));
  assert.ok(!member.includes("list_proposals"), "a member cannot read every proposal");
  assert.ok(!member.some((n) => TOOLS.find((t) => t.name === n)?.scope === "admin"));
  // A token made before the mine scope existed holds only what it held then: none of the
  // member's own records.
  assert.ok(!member.includes("waiting_for_me"), "mine is given only when asked for");
  assert.ok(
    names(capScopes(["mine"], { steward: false, admin: false })).includes("waiting_for_me"),
  );

  const steward = names(
    capScopes(["propose", "steward", "admin"], { steward: true, admin: false }),
  );
  assert.ok(steward.includes("list_proposals"));
  assert.ok(!steward.includes("feature_proposal") && !steward.includes("read_audit_log"));

  const admin = names(
    capScopes(["mine", "propose", "steward", "admin"], { steward: true, admin: true }),
  );
  assert.equal(admin.length, TOOLS.length);
});

test("every write says so in its hints, and every read is read-only", () => {
  for (const t of TOOLS) {
    const writes = /^(propose|withdraw|feature|unfeature|hand|mark|decline|save|decide)_/.test(
      t.name,
    );
    assert.equal(t.hints.readOnlyHint, !writes, t.name);
    assert.equal(t.hints.openWorldHint, false, `${t.name} reaches nothing outside Asylon`);
    assert.ok(t.description.length > 60, `${t.name} says when to use it and what comes back`);
  }
});
