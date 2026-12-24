/**
 * Parcel checks in the database (migration 0021): the founding circle's shortlist of the farms for
 * sale in the region in force, and what each check on them found, each with a `parcel` ledger
 * entry under no member. Members at founding or resident, and the founder, keep and read them;
 * no one else, since what a test finds bears on a price. lib/parcel-checks.ts holds the rules.
 */
import "server-only";
import type { ParcelNeed } from "@asylon/model";
import { choice } from "@/lib/choice";
import { ROLL_STAGES } from "@/lib/consent";
import type { Candidate } from "@/lib/farms";
import { type ParcelChecklist, parcelChecklist } from "@/lib/parcel";
import { parcelCandidates } from "@/lib/parcel-candidates";
import {
  type Finding,
  type FindingInput,
  OUTCOME_LABEL,
  SHORTLIST_MAX,
  standing,
  writtenChecks,
} from "@/lib/parcel-checks";
import { parcelValue } from "@/lib/parcel-format";
import { audit } from "./audit";
import type { Viewer } from "./auth/viewer";
import { pg } from "./db";
import { appendEntry } from "./ledger";
import { readSettings } from "./settings";
import type { Sql } from "./sql";

/** Whether this member keeps the checks: at founding or resident, or the founder. */
export const keepsChecks = (stage: string, admin: boolean) =>
  admin || (ROLL_STAGES as readonly string[]).includes(stage);

export interface ParcelScope {
  checklist: ParcelChecklist;
  country: string;
  /** The plan's thresholds at the village size in force. */
  needs: ParcelNeed[];
  /** The farms for sale gathered in the region in force, by id; none when it has none gathered. */
  farms: Map<string, Candidate>;
  /** The research's named target and runner up, for the top of the list. */
  named: { target: string | null; runnerUp: string | null };
}

/** The region in force, its plan's thresholds and its farms for sale; null if it has no plan. */
export async function parcelScope(): Promise<ParcelScope | null> {
  const ch = choice(await readSettings());
  const checklist = parcelChecklist(ch);
  if (!checklist) return null;
  const found = parcelCandidates(ch, checklist.grown);
  return {
    checklist,
    country: checklist.region.region.country,
    needs: checklist.rows.map((r) => r.need),
    farms: new Map((found?.rows ?? []).map((r) => [r.c.id, r.c])),
    named: { target: found?.target.id ?? null, runnerUp: found?.runnerUp.id ?? null },
  };
}

export interface ShortlistEntry {
  id: number;
  parcel: string;
  reason: string;
  added_by: string | null;
  added_at: Date;
  dropped_reason: string | null;
  dropped_by: string | null;
  dropped_at: Date | null;
}

/** Every farm the circle has shortlisted, the current ones first, then the dropped, newest first. */
export async function shortlist(): Promise<ShortlistEntry[]> {
  return pg()<ShortlistEntry[]>`
    select s.id::int as id, s.parcel, s.reason,
           case when a.id is null then null
                else coalesce(nullif(a.display_name, ''), 'A member with no name yet') end
             as added_by,
           s.added_at, s.dropped_reason,
           case when d.id is null then null
                else coalesce(nullif(d.display_name, ''), 'A member with no name yet') end
             as dropped_by,
           s.dropped_at
      from asylon.parcel_shortlist s
      left join asylon.members a on a.id = s.added_by
      left join asylon.members d on d.id = s.dropped_by
     order by (s.dropped_at is null) desc, coalesce(s.dropped_at, s.added_at) desc, s.id desc`;
}

/** What the checks found on these farms, oldest first. */
export async function findingsOn(parcels: string[]): Promise<Finding[]> {
  if (!parcels.length) return [];
  return pg()<Finding[]>`
    select f.id::int as id, f.parcel, f.item, f.value, f.unit, f.outcome, f.note, f.evidence_sha256,
           case when m.id is null then null
                else coalesce(nullif(m.display_name, ''), 'A member with no name yet') end
             as recorded_by,
           f.recorded_at, f.ledger_seq
      from asylon.parcel_findings f left join asylon.members m on m.id = f.recorded_by
     where f.parcel = any(${parcels}) order by f.recorded_at, f.id`;
}

type Result = { ok: boolean; message: string };
type By = Pick<Viewer, "memberId" | "actor" | "admin">;

const REFUSED: Result = {
  ok: false,
  message:
    "The founding circle keeps these checks: members at founding or resident, and the founder.",
};

async function mayKeep(tx: Sql, by: By) {
  const [m] = await tx<{ stage: string }[]>`
    select stage from asylon.members where id = ${by.memberId}`;
  return keepsChecks(m?.stage ?? "", by.admin);
}

/** Puts a farm for sale in the region in force on the shortlist, up to SHORTLIST_MAX at once. */
export async function addToShortlist(
  by: By,
  scope: ParcelScope,
  parcel: string,
  reason: string,
): Promise<Result> {
  const farm = scope.farms.get(parcel);
  if (!farm) return { ok: false, message: "That farm is not among those for sale in the region." };
  try {
    return await pg().begin(async (tx) => {
      if (!(await mayKeep(tx, by))) return REFUSED;
      // One change to the shortlist at a time, so two members cannot both add the fourth farm.
      await tx`select pg_advisory_xact_lock(hashtext('asylon.parcel_shortlist'))`;
      const active = await tx<{ parcel: string }[]>`
        select parcel from asylon.parcel_shortlist where dropped_at is null`;
      if (active.some((a) => a.parcel === parcel))
        return { ok: false, message: `${farm.name} is on the shortlist already.` };
      if (active.length >= SHORTLIST_MAX)
        return {
          ok: false,
          message: `The shortlist holds ${SHORTLIST_MAX} farms, as many as the plan has the circle check at once. Drop one first.`,
        };
      const entry = await appendEntry(tx, {
        kind: "parcel",
        refId: `parcel-shortlisted-${parcel}`,
        memberId: null,
        record: { type: "parcel_shortlisted", parcel, reason },
      });
      await tx`
        insert into asylon.parcel_shortlist (parcel, reason, added_by, added_seq)
        values (${parcel}, ${reason}, ${by.memberId}, ${entry.seq})`;
      await audit({ actor: by.actor, action: "parcel.shortlisted", detail: { parcel } }, tx);
      return { ok: true, message: `${farm.name} is on the shortlist.` };
    });
  } catch (e) {
    console.error("parcels: shortlist failed", e instanceof Error ? e.message : e);
    return { ok: false, message: "The database refused it, so nothing changed. Try again." };
  }
}

/** Takes a farm off the shortlist; what its checks found stays on record. */
export async function dropFromShortlist(
  by: By,
  parcel: string,
  reason: string,
  name: string,
): Promise<Result> {
  try {
    return await pg().begin(async (tx) => {
      if (!(await mayKeep(tx, by))) return REFUSED;
      await tx`select pg_advisory_xact_lock(hashtext('asylon.parcel_shortlist'))`;
      const [on] = await tx<{ id: number }[]>`
        select id::int as id from asylon.parcel_shortlist
         where parcel = ${parcel} and dropped_at is null`;
      if (!on) return { ok: false, message: "That farm is not on the shortlist." };
      const entry = await appendEntry(tx, {
        kind: "parcel",
        refId: `parcel-dropped-${parcel}`,
        memberId: null,
        record: { type: "parcel_dropped", parcel, reason },
      });
      await tx`
        update asylon.parcel_shortlist
           set dropped_reason = ${reason}, dropped_by = ${by.memberId}, dropped_at = now(),
               dropped_seq = ${entry.seq}
         where id = ${on.id}`;
      await audit({ actor: by.actor, action: "parcel.dropped", detail: { parcel } }, tx);
      return {
        ok: true,
        message: `${name} is off the shortlist. What its checks found stays on record.`,
      };
    });
  } catch (e) {
    console.error("parcels: drop failed", e instanceof Error ? e.message : e);
    return { ok: false, message: "The database refused it, so nothing changed. Try again." };
  }
}

/**
 * Records a finding on a shortlisted farm: a measurement of one of the plan's thresholds, in that
 * threshold's unit, or a written check that applies in the region's country.
 */
export async function recordFinding(by: By, scope: ParcelScope, f: FindingInput): Promise<Result> {
  const farm = scope.farms.get(f.parcel);
  if (!farm) return { ok: false, message: "That farm is not on the shortlist." };
  const need = f.kind === "measure" ? scope.needs.find((n) => n.id === f.item) : undefined;
  const written =
    f.kind === "written" ? writtenChecks(scope.country).find((w) => w.id === f.item) : undefined;
  if (f.kind === "measure" && !need)
    return { ok: false, message: "The plan in force has no such threshold." };
  if (f.kind === "written" && !written)
    return { ok: false, message: "That written check does not apply where this farm lies." };
  const value = f.kind === "measure" ? f.value : null;
  const unit = need?.unit ?? null;
  const outcome = f.kind === "written" ? f.outcome : null;
  try {
    return await pg().begin(async (tx) => {
      if (!(await mayKeep(tx, by))) return REFUSED;
      const [on] = await tx`
        select 1 from asylon.parcel_shortlist
         where parcel = ${f.parcel} and dropped_at is null for share`;
      if (!on) return { ok: false, message: "That farm is not on the shortlist." };
      const entry = await appendEntry(tx, {
        kind: "parcel",
        refId: `parcel-finding-${f.parcel}-${f.item}`,
        memberId: null,
        record: {
          type: "parcel_finding",
          parcel: f.parcel,
          item: f.item,
          // A measurement is often a fraction, and a ledger record holds only whole numbers.
          value: value === null ? null : String(value),
          unit,
          outcome,
          note: f.note,
          evidence_sha256: f.evidence,
        },
      });
      await tx`
        insert into asylon.parcel_findings
          (parcel, item, value, unit, outcome, note, evidence_sha256, recorded_by, ledger_seq)
        values (${f.parcel}, ${f.item}, ${value}, ${unit}, ${outcome}, ${f.note}, ${f.evidence},
                ${by.memberId}, ${entry.seq})`;
      await audit(
        { actor: by.actor, action: "parcel.finding", detail: { parcel: f.parcel, item: f.item } },
        tx,
      );
      if (need && value !== null) {
        const all = await findingsOnTx(tx, f.parcel);
        const k = standing({
          needs: scope.needs,
          areaHa: farm.area_ha,
          country: scope.country,
          findings: all,
        }).checks.find((c) => c.need.id === need.id);
        const word =
          k?.verdict === "meets"
            ? "it reaches the plan's high end"
            : k?.verdict === "central"
              ? "it reaches the plan's central figure, short of its high end"
              : "it falls short of the plan's central figure";
        return {
          ok: true,
          message: `Recorded: ${need.label.toLowerCase()}, ${parcelValue(need.unit, value, scope.country !== "US")}. Against the plan, ${word}.`,
        };
      }
      return {
        ok: true,
        message: `Recorded: ${written?.label.toLowerCase()}, ${OUTCOME_LABEL[outcome ?? "clear"].toLowerCase()}.`,
      };
    });
  } catch (e) {
    console.error("parcels: finding failed", e instanceof Error ? e.message : e);
    return { ok: false, message: "The database refused it, so nothing was recorded. Try again." };
  }
}

async function findingsOnTx(tx: Sql, parcel: string): Promise<Finding[]> {
  return tx<Finding[]>`
    select id::int as id, parcel, item, value, unit, outcome, note, evidence_sha256,
           null as recorded_by, recorded_at, ledger_seq
      from asylon.parcel_findings where parcel = ${parcel} order by recorded_at, id`;
}

/** What the member put on or took off the shortlist and the findings they recorded, for their export. */
export async function myParcelRecords(memberId: string) {
  const [shortlisted, dropped, findings] = await Promise.all([
    pg()`
      select parcel, reason, added_at, added_seq from asylon.parcel_shortlist
       where added_by = ${memberId} order by added_at`,
    pg()`
      select parcel, dropped_reason as reason, dropped_at, dropped_seq from asylon.parcel_shortlist
       where dropped_by = ${memberId} order by dropped_at`,
    pg()`
      select parcel, item, value, unit, outcome, note, evidence_sha256, recorded_at, ledger_seq
        from asylon.parcel_findings where recorded_by = ${memberId} order by recorded_at`,
  ]);
  return { shortlisted, dropped, findings };
}
