// Parcel checks at the edge: which written checks a farm needs where it lies, how a farm stands once
// its findings are set against the plan's thresholds, and how the forms are read (lib/parcel-checks.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ParcelNeed } from "@asylon/model";
import {
  type Finding,
  parseDrop,
  parseFinding,
  parseShortlist,
  standing,
  writtenChecks,
} from "../lib/parcel-checks.ts";

const need = (id: ParcelNeed["id"], value: number, unit: string): ParcelNeed => ({
  id,
  label: id,
  value: { low: value * 0.8, value, high: value * 1.25 },
  unit,
});
const NEEDS = [need("land", 100, "acres"), need("well", 20, "L/min"), need("septic", 8, "sites")];
let n = 0;
const finding = (item: string, f: Partial<Finding>): Finding => ({
  id: ++n,
  parcel: "farm-1",
  item,
  value: null,
  unit: null,
  outcome: null,
  note: "Measured by the circle.",
  evidence_sha256: "a".repeat(64),
  recorded_by: "Ada Test",
  recorded_at: new Date(2026, 11, 5, 0, n),
  ledger_seq: n,
  ...f,
});

test("a farm in Uruguay needs the Intendencia's and a lawyer's readings; elsewhere only four", () => {
  assert.deepEqual(
    writtenChecks("UY").map((w) => w.id),
    ["title", "water", "soil", "rules", "category", "supply"],
  );
  assert.deepEqual(
    writtenChecks("NZ").map((w) => w.id),
    ["title", "water", "soil", "rules"],
  );
});

test("a farm stands on its latest measurements over what its listed area says", () => {
  // 50 ha is about 123.6 acres: enough land on its area alone, the well and septic unknown.
  const bare = standing({ needs: NEEDS, areaHa: 50, country: "NZ", findings: [] });
  assert.deepEqual(
    bare.checks.map((k) => k.verdict),
    ["central", "unknown", "unknown"],
  );
  assert.equal(bare.measuredCount, 0);
  assert.equal(bare.ready, false);

  const measured = standing({
    needs: NEEDS,
    areaHa: 50,
    country: "NZ",
    findings: [
      finding("well", { value: 12, unit: "L/min" }),
      finding("well", { value: 26, unit: "L/min" }),
      finding("septic", { value: 9, unit: "sites" }),
      // A measurement in another unit than the plan's is set aside, not misread.
      finding("land", { value: 1, unit: "ha" }),
    ],
  });
  assert.deepEqual(
    measured.checks.map((k) => [k.need.id, k.verdict, k.measured?.value ?? null]),
    [
      ["land", "central", null],
      ["well", "meets", 26],
      ["septic", "central", 9],
    ],
    "the later well test takes the place of the first",
  );
  assert.equal(measured.measuredCount, 2);
  assert.equal(measured.ready, false, "no written check is in yet");

  const written = ["title", "water", "soil", "rules"].map((id) =>
    finding(id, { outcome: "clear" }),
  );
  const all = standing({
    needs: NEEDS,
    areaHa: 50,
    country: "NZ",
    findings: [
      finding("well", { value: 26, unit: "L/min" }),
      finding("septic", { value: 9, unit: "sites" }),
      ...written,
    ],
  });
  assert.equal(all.clearCount, 4);
  assert.equal(all.ready, true, "every threshold at least central, every written check clear");

  const problem = standing({
    needs: NEEDS,
    areaHa: 50,
    country: "NZ",
    findings: [
      ...all.checks.flatMap((k) => (k.measured ? [k.measured] : [])),
      ...written,
      finding("title", { outcome: "problem" }),
    ],
  });
  assert.equal(problem.clearCount, 3);
  assert.equal(problem.ready, false, "a later problem with the title takes it out");

  const short = standing({
    needs: NEEDS,
    areaHa: 20,
    country: "NZ",
    findings: [
      finding("well", { value: 26, unit: "L/min" }),
      finding("septic", { value: 9, unit: "sites" }),
      ...written,
    ],
  });
  assert.equal(short.checks[0]?.verdict, "short", "20 ha is short of 100 acres");
  assert.equal(short.ready, false);
});

test("the forms are read at the edge", () => {
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };
  assert.deepEqual(
    parseShortlist(form({ parcel: "carape-98-3ha", reason: "  The research's runner up.  " })),
    {
      ok: true,
      parcel: "carape-98-3ha",
      reason: "The research's runner up.",
    },
  );
  assert.match(
    (parseShortlist(form({ parcel: "../x", reason: "A good reason here." })) as { message: string })
      .message,
    /Choose a farm/,
  );
  assert.match(
    (parseShortlist(form({ parcel: "farm-1", reason: "short" })) as { message: string }).message,
    /at least 10/,
  );
  assert.match(
    (
      parseDrop(form({ parcel: "farm-1", reason: "The title is not clean." })) as {
        message: string;
      }
    ).message,
    /Tick the box/,
  );
  assert.ok(
    parseDrop(form({ parcel: "farm-1", reason: "The title is not clean.", confirm: "on" })).ok,
  );

  const base = {
    parcel: "farm-1",
    note: "A 24 hour pumping test.",
    evidence_sha256: "B".repeat(64),
  };
  const m = parseFinding(form({ ...base, kind: "measure", item: "well", value: "1,250.5" }));
  assert.deepEqual(m, {
    ok: true,
    finding: {
      parcel: "farm-1",
      kind: "measure",
      item: "well",
      value: 1250.5,
      note: "A 24 hour pumping test.",
      evidence: "b".repeat(64),
    },
  });
  const typed = parseFinding(
    form({
      ...base,
      evidence_sha256: "",
      evidence_typed: "c".repeat(64),
      kind: "written",
      item: "title",
      outcome: "clear",
    }),
  );
  assert.ok(typed.ok && typed.finding.evidence === "c".repeat(64), "a typed fingerprint is taken");
  const no = (fields: Record<string, string>, why: RegExp) => {
    const r = parseFinding(form({ ...base, kind: "measure", item: "well", value: "3", ...fields }));
    assert.ok(!r.ok);
    assert.match(r.message, why);
  };
  no({ evidence_sha256: "" }, /fingerprint/);
  no({ value: "-1" }, /zero or more/);
  no({ value: "" }, /zero or more/);
  no({ value: "lots" }, /zero or more/);
  no({ item: "moat" }, /what was measured/);
  no({ note: "ok" }, /at least 10/);
  no({ kind: "written", item: "title", outcome: "maybe" }, /clear or a problem/);
  no({ kind: "written", item: "well", outcome: "clear" }, /which written check/);
  no({ kind: "other" }, /measurement or a written check/);
});
