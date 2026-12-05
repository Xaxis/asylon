/**
 * The founding circle's vote in the database (migration 0011): opening a round, casting and
 * changing a ballot, the turnout, and the close that counts it. What a round may hold and how it is
 * counted is site/lib/vote.ts; the count itself is model/src/schulze.ts.
 *
 * Secrecy: a ballot is stored with its member, so that each member has one, but only that member's
 * own pages ever read it (the ballot page, their receipts, their export). Nothing here gives a
 * steward or the founder anyone's ballot: the admin's pages read counts, and the ledger records a
 * salted hash of each ballot with no member in the record.
 *
 * Closing happens in the daily job and on the first request to a page that shows the round after
 * its closing time (`closeDue`), once: the round's row is locked and a closed round is never
 * changed (a trigger in 0011). A binding result is written as the location.pin setting in the same
 * transaction, through writeSetting (site/server/settings.ts), credited to the founding circle.
 *
 * A member may also sign a ballot with one of their proven Bitcoin keys (migration 0015): the text
 * is lib/vote.ts ballotStatement, which holds the ranking and the salt, and castBallot builds it
 * again and checks the signature and the key inside the same transaction as the write. The count
 * and what is published do not change: a signature is the member's own evidence, kept with the
 * ballot and in their ledger record. orangecheck's Vote protocol is not used here: it weighs by
 * Bitcoin held and has no roll by design, while the charter gives each member one equal ballot.
 */
import "server-only";
import { randomBytes } from "node:crypto";
import { type Ballot, normalBallot } from "@asylon/model";
import { canonical } from "@asylon/model/canonical";
import { verifySignature } from "@orangecheck/bip322";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { siteData } from "@/lib/location";
import { type Pin, parseValue } from "@/lib/settings";
import { signatureFormat, VERIFIER } from "@/lib/signature";
import {
  ballotStatement,
  type CastBallot,
  CIRCLE,
  checkShortlist,
  checkWindow,
  countRound,
  eligibleRegions,
  isBallotSalt,
  NO_BALLOT_STAGES,
  pinReason,
  type RoundResult,
  VOTER_STAGES,
} from "@/lib/vote";
import { audit } from "./audit";
import type { Viewer } from "./auth/viewer";
import { sha256 } from "./crypto";
import { pg } from "./db";
import { env } from "./env";
import { appendEntry } from "./ledger";
import { settingsContext, writeSetting } from "./settings";

export interface Round {
  id: number;
  shortlist: string[];
  opens_at: Date;
  closes_at: Date;
  created_at: Date;
  closed_at: Date | null;
  result: RoundResult | null;
  binding: boolean | null;
  pin_version: number | null;
}

/** The regions a round may hold, in the research's order, and every scored region's country. */
export function ballotRegions() {
  const regions = siteData().regions;
  return {
    eligible: eligibleRegions(regions),
    known: new Set(regions.map((r) => r.id)),
    countryOf: (id: string) => regions.find((r) => r.id === id)?.country ?? "",
    names: Object.fromEntries(regions.map((r) => [r.id, r.name])),
  };
}

/** The regions members proposed that research has scored: the founder featured each first. */
export async function proposedRegions(): Promise<string[]> {
  const rows = await pg()<{ region_id: string }[]>`
    select distinct region_id from asylon.proposals
     where status = 'scored' and region_id is not null`;
  return rows.map((r) => r.region_id);
}

/** Every round, newest first. */
export async function rounds(): Promise<Round[]> {
  return pg()<Round[]>`
    select id, shortlist, opens_at, closes_at, created_at, closed_at, result, binding, pin_version
      from asylon.vote_rounds order by id desc`;
}

/** One round by its number, or null. */
export async function round(id: number): Promise<Round | null> {
  const [r] = await pg()<Round[]>`
    select id, shortlist, opens_at, closes_at, created_at, closed_at, result, binding, pin_version
      from asylon.vote_rounds where id = ${id}`;
  return r ?? null;
}

/** The round not yet counted (upcoming, open, or past its closing), if there is one. */
export async function currentRound(): Promise<Round | null> {
  const [r] = await pg()<Round[]>`
    select id, shortlist, opens_at, closes_at, created_at, closed_at, result, binding, pin_version
      from asylon.vote_rounds where closed_at is null`;
  return r ?? null;
}

/** Counts only, never whose: the roll, ballots that count, advisory ballots. */
export async function turnout(
  id: number,
): Promise<{ roll: number; counted: number; advisory: number }> {
  const [t] = await pg()<{ roll: number; counted: number; advisory: number }[]>`
    select (select count(*)::int from asylon.vote_electors where round_id = ${id}) as roll,
           (select count(*)::int from asylon.vote_ballots b
              join asylon.vote_electors e on e.round_id = b.round_id and e.member_id = b.member_id
             where b.round_id = ${id}) as counted,
           (select count(*)::int from asylon.vote_ballots b
             where b.round_id = ${id}
               and not exists (select 1 from asylon.vote_electors e
                                where e.round_id = b.round_id and e.member_id = b.member_id)) as advisory`;
  return t ?? { roll: 0, counted: 0, advisory: 0 };
}

/** The member's own place in a round: on the roll or not, and their ballot if they cast one. */
export async function myPart(
  memberId: string,
  id: number,
): Promise<{
  onRoll: boolean;
  ballot: {
    ranking: string[][];
    cast_at: Date;
    changed_at: Date;
    changes: number;
    ledger_seq: number;
    /** The proven key it is also signed with, if any. */
    key_address: string | null;
  } | null;
}> {
  const [row] = await pg()<
    {
      on_roll: boolean;
      ranking: string[][] | null;
      cast_at: Date | null;
      changed_at: Date | null;
      changes: number | null;
      ledger_seq: number | null;
      key_address: string | null;
    }[]
  >`
    select exists (select 1 from asylon.vote_electors where round_id = ${id} and member_id = ${memberId}) as on_roll,
           b.ranking, b.cast_at, b.changed_at, b.changes, b.ledger_seq, b.key_address
      from (select 1) one
      left join asylon.vote_ballots b on b.round_id = ${id} and b.member_id = ${memberId}`;
  const r = row;
  return {
    onRoll: !!r?.on_roll,
    ballot:
      r?.ranking && r.cast_at && r.changed_at && r.changes !== null && r.ledger_seq !== null
        ? {
            ranking: r.ranking,
            cast_at: r.cast_at,
            changed_at: r.changed_at,
            changes: r.changes,
            ledger_seq: Number(r.ledger_seq),
            key_address: r.key_address,
          }
        : null,
  };
}

/** SHA-256 of the canonical JSON {ranking, round, salt}: what a ballot's ledger entry holds. */
export const ballotHash = (round: number, ranking: Ballot, salt: string) =>
  sha256(canonical({ ranking, round, salt }));

type Outcome = { ok: true; message: string } | { ok: false; message: string };

/**
 * Opens a round for the founder: the shortlist checked against the published floors, the window
 * against now, then the round, its roll (every member at candidate, founding or resident now), a
 * ledger entry naming the shortlist and the dates, and an audit row, all or none. Refused while
 * another round is not yet counted.
 */
export async function openRound(
  by: Pick<Viewer, "memberId" | "actor" | "admin">,
  input: { shortlist: string[]; opens: Date | null; closes: Date },
): Promise<Outcome & { id?: number }> {
  if (!by.admin) return { ok: false, message: "Only the founder opens a round." };
  const { eligible, known } = ballotRegions();
  const list = checkShortlist(input.shortlist, eligible, known);
  if (!list.ok) return list;
  const window = checkWindow(input.opens, input.closes, new Date());
  if (!window.ok) return window;
  try {
    const id = await pg().begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtext('asylon.vote'))`;
      const [open] = await tx<{ id: number }[]>`
        select id from asylon.vote_rounds where closed_at is null`;
      if (open) return { busy: open.id };
      const [{ next } = { next: 1 }] = await tx<{ next: number }[]>`
        select coalesce(max(id), 0) + 1 as next from asylon.vote_rounds`;
      await tx`
        insert into asylon.vote_rounds (id, shortlist, opens_at, closes_at, opened_by)
        values (${next}, ${tx.json(list.shortlist)}, ${window.opensAt}, ${window.closesAt}, ${by.memberId})`;
      const roll = await tx`
        insert into asylon.vote_electors (round_id, member_id, stage)
        select ${next}, id, stage from asylon.members where stage = any(${[...VOTER_STAGES]})`;
      await appendEntry(tx, {
        kind: "vote",
        refId: `round-${next}`,
        memberId: null,
        record: {
          type: "vote_opened",
          round: next,
          shortlist: list.shortlist.join(","),
          opens_at: window.opensAt.toISOString(),
          closes_at: window.closesAt.toISOString(),
          roll: roll.count,
        },
      });
      await audit(
        {
          actor: by.actor,
          action: "vote.opened",
          detail: {
            round: next,
            shortlist: list.shortlist,
            opens_at: window.opensAt.toISOString(),
            closes_at: window.closesAt.toISOString(),
            roll: roll.count,
          },
        },
        tx,
      );
      return { id: next };
    });
    if ("busy" in id)
      return {
        ok: false,
        message: `Round ${id.busy} is not yet counted: one round at a time, so two results can never both bind.`,
      };
    revalidatePath("/location");
    const at = (d: Date) => `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
    return {
      ok: true,
      id: id.id,
      message:
        window.opensAt.getTime() > Date.now()
          ? `Round ${id.id} is announced: ballots open at ${at(window.opensAt)} and close at ${at(window.closesAt)}.`
          : `Round ${id.id} is open until ${at(window.closesAt)}.`,
    };
  } catch (e) {
    console.error("vote: open failed", e instanceof Error ? e.message : e);
    return {
      ok: false,
      message: "The database refused the round, so nothing was opened. Try again.",
    };
  }
}

/** A ballot's signature by one of the member's proven keys, as the form sends it. */
export interface BallotKey {
  address: string;
  signature: string;
  /** The salt the signed text carries, which then becomes the ballot's own. */
  salt: string;
}

/**
 * Casts or changes the member's ballot in the round now open: a new salt, the ballot's hash on the
 * ledger under the member (so it is among their receipts) with no member in the record, and the
 * ballot itself, in one transaction. An alumnus may not vote; anyone else off the roll votes
 * advisorily. The ballot is parsed already (lib/vote.ts parseBallot) and is checked again against
 * the round's own shortlist here. With a key, the salt is the one the member signed, the text is
 * built again here, and the ballot is written only if the address is one of the member's keys not
 * revoked and the signature is by it over exactly that text.
 */
export async function castBallot(
  by: Pick<Viewer, "memberId">,
  id: number,
  ranking: Ballot,
  key?: BallotKey,
): Promise<Outcome & { seq?: number }> {
  if (key && !isBallotSalt(key.salt))
    return { ok: false, message: "This ballot page is out of date. Reload it and sign again." };
  try {
    return await pg().begin(async (tx) => {
      const [r] = await tx<{ shortlist: string[]; open: boolean }[]>`
        select shortlist, (closed_at is null and now() >= opens_at and now() < closes_at) as open
          from asylon.vote_rounds where id = ${id} for share`;
      if (!r?.open) return { ok: false, message: "This round is not open for ballots." } as const;
      const [m] = await tx<{ stage: string }[]>`
        select stage from asylon.members where id = ${by.memberId}`;
      if (!m || (NO_BALLOT_STAGES as readonly string[]).includes(m.stage))
        return { ok: false, message: "Members who have left do not vote." } as const;
      let ballot: string[][];
      try {
        ballot = normalBallot(r.shortlist, ranking);
      } catch {
        return { ok: false, message: "That region is not on this ballot." } as const;
      }
      if (!ballot.length) return { ok: false, message: "Rank at least one region." } as const;
      let statement: string | null = null;
      if (key) {
        const [k] = await tx`
          select 1 from asylon.keys
           where member_id = ${by.memberId} and address = ${key.address} and revoked_at is null
           for share`;
        if (!k)
          return { ok: false, message: "That address isn't one of your proven keys." } as const;
        statement = ballotStatement({
          origin: env().PUBLIC_ORIGIN,
          round: id,
          shortlist: r.shortlist,
          ballot,
          names: regionNames(),
          salt: key.salt,
        });
        let ok = false;
        try {
          ok = verifySignature(key.address, statement, key.signature);
        } catch {
          ok = false;
        }
        if (!ok)
          return {
            ok: false,
            message:
              "That signature doesn't match this ballot and address. If you changed a rank after copying the text, copy it again and sign that.",
          } as const;
      }
      const [before] = await tx<{ changes: number }[]>`
        select changes from asylon.vote_ballots
         where round_id = ${id} and member_id = ${by.memberId} for update`;
      const change = before ? before.changes + 1 : 0;
      const salt = key?.salt ?? randomBytes(32).toString("hex");
      const hash = ballotHash(id, ballot, salt);
      const { seq } = await appendEntry(tx, {
        kind: "ballot",
        refId: `round-${id}`,
        memberId: by.memberId,
        record: {
          type: "ballot",
          round: id,
          ballot_sha256: hash,
          change,
          // An unsigned ballot's record keeps the shape it always had.
          ...(key && statement !== null
            ? {
                key_address: key.address,
                key_signature: key.signature,
                signature_format: signatureFormat(key.signature),
                statement_sha256: sha256(statement),
                verifier: VERIFIER,
              }
            : {}),
          at: new Date().toISOString(),
        },
      });
      await tx`
        insert into asylon.vote_ballots
          (round_id, member_id, ranking, salt, ballot_sha256, ledger_seq, key_address, key_signature, statement)
        values (${id}, ${by.memberId}, ${tx.json(ballot)}, ${salt}, ${hash}, ${seq},
                ${key?.address ?? null}, ${key?.signature ?? null}, ${statement})
        on conflict (round_id, member_id) do update
          set ranking = excluded.ranking, salt = excluded.salt,
              ballot_sha256 = excluded.ballot_sha256, ledger_seq = excluded.ledger_seq,
              key_address = excluded.key_address, key_signature = excluded.key_signature,
              statement = excluded.statement,
              changed_at = now(), changes = asylon.vote_ballots.changes + 1`;
      const signed = key ? ` It is signed with your key ${key.address}.` : "";
      return {
        ok: true,
        seq,
        message: before
          ? `Your ballot is changed. The new one is the one counted, and its receipt is with your others.${signed}`
          : `Your ballot is cast. Its receipt is with your others; you can change it until the round closes.${signed}`,
      } as const;
    });
  } catch (e) {
    console.error("vote: cast failed", e instanceof Error ? e.message : e);
    return {
      ok: false,
      message: "The database refused the ballot, so nothing was cast. Try again.",
    };
  }
}

/** Each region's name by id, as the ballot and its signed text show it. */
export const regionNames = (): Record<string, string> =>
  Object.fromEntries(siteData().regions.map((r) => [r.id, r.name]));

/**
 * Counts one round past its closing time, once: locks it, reads every ballot with its ledger leaf
 * and whether its member is on the roll, counts, writes the count into the round, puts the count's
 * fingerprint on the ledger, and, when more than half the roll voted, saves the result as the
 * location.pin setting credited to the founding circle. Returns null when the round was not due
 * (still open, or counted already).
 */
export async function closeRound(
  id: number,
  how: "cron" | "request",
): Promise<{ id: number; binding: boolean } | null> {
  const { countryOf } = ballotRegions();
  return pg().begin(async (tx) => {
    const [r] = await tx<{ shortlist: string[] }[]>`
      select shortlist from asylon.vote_rounds
       where id = ${id} and closed_at is null and closes_at <= now() for update`;
    if (!r) return null;
    const ballots = await tx<{ ranking: string[][]; leaf: string; on_roll: boolean }[]>`
      select b.ranking, l.leaf,
             exists (select 1 from asylon.vote_electors e
                      where e.round_id = b.round_id and e.member_id = b.member_id) as on_roll
        from asylon.vote_ballots b join asylon.ledger_entries l on l.seq = b.ledger_seq
       where b.round_id = ${id}`;
    const [{ roll } = { roll: 0 }] = await tx<{ roll: number }[]>`
      select count(*)::int as roll from asylon.vote_electors where round_id = ${id}`;
    const cast: CastBallot[] = ballots.map((b) => ({
      ranking: b.ranking,
      leaf: b.leaf,
      onRoll: b.on_roll,
    }));
    const result = countRound(r.shortlist, cast, roll, countryOf);
    let pinVersion: number | null = null;
    let pinRefused: string | null = null;
    if (result.binding) {
      const pin = parseValue(
        "location.pin",
        {
          primary: result.pick.primary,
          backups: result.pick.backups,
          reason: pinReason(id, result.turnout, result.roll),
        },
        settingsContext(),
      );
      if (pin.ok && pin.value) {
        const p = pin.value as Pin;
        const saved = await writeSetting(tx, "location.pin", p, p.reason, {
          role: "circle",
          round: id,
        });
        pinVersion = saved.id;
      } else pinRefused = pin.ok ? "no value" : pin.message;
    }
    const published = { ...result, ...(pinRefused ? { pin_refused: pinRefused } : {}) };
    await tx`
      update asylon.vote_rounds
         set closed_at = now(), result = ${tx.json(published)}, binding = ${result.binding},
             pin_version = ${pinVersion}
       where id = ${id}`;
    await appendEntry(tx, {
      kind: "vote",
      refId: `round-${id}`,
      memberId: null,
      record: {
        type: "vote_closed",
        round: id,
        binding: result.binding,
        roll: result.roll,
        turnout: result.turnout,
        order: result.counted.order.join(","),
        result_sha256: sha256(canonical(published)),
        at: new Date().toISOString(),
      },
    });
    await audit(
      {
        actor: CIRCLE,
        action: "vote.closed",
        detail: {
          round: id,
          binding: result.binding,
          roll: result.roll,
          turnout: result.turnout,
          advisory: result.advisory.ballots,
          order: result.counted.order,
          pin_version: pinVersion,
          ...(pinRefused ? { pin_refused: pinRefused } : {}),
          closed_by: how,
        },
      },
      tx,
    );
    return { id, binding: result.binding };
  });
}

/**
 * Counts every round past its closing time. From a page, the public pages are told to regenerate
 * after the response; from a route handler (the daily job, the MCP server) at once. Never throws:
 * a round it could not count is logged, returned in `failed`, and tried again by the next request
 * or the next day.
 */
export async function closeDue(
  how: "cron" | "request",
  refresh: "now" | "after" = how === "cron" ? "now" : "after",
): Promise<{ closed: number[]; failed: string[] }> {
  const closed: number[] = [];
  const failed: string[] = [];
  let due: { id: number }[];
  try {
    due = await pg()<{ id: number }[]>`
      select id from asylon.vote_rounds where closed_at is null and closes_at <= now()`;
  } catch (e) {
    console.error("vote: could not read the rounds", e instanceof Error ? e.message : e);
    return { closed, failed: ["the rounds could not be read"] };
  }
  for (const { id } of due) {
    try {
      const r = await closeRound(id, how);
      if (r) closed.push(r.id);
    } catch (e) {
      failed.push(`round ${id}`);
      console.error(`vote: counting round ${id} failed`, e instanceof Error ? e.message : e);
    }
  }
  if (closed.length) {
    const regenerate = () => revalidatePath("/", "layout");
    if (refresh === "now") regenerate();
    else after(regenerate);
  }
  return { closed, failed };
}

/** The latest version of location.pin, whatever its value, and who saved it. */
export async function latestPin(): Promise<{
  id: number;
  value: Pin | null;
  reason: string;
  set_at: Date;
  role: string;
} | null> {
  const [v] = await pg()<
    { id: number; value: Pin | null; reason: string; set_at: Date; role: string }[]
  >`
    select id, value, reason, set_at, set_by_role as role from asylon.settings_versions
     where key = 'location.pin' order by id desc limit 1`;
  return v ? { ...v, id: Number(v.id) } : null;
}

/**
 * What the public pages show of the vote: every round, the newest binding one, and the choice
 * saved after it by the founder or a steward, if one was, to show beside the circle's result. Null
 * when the database cannot be read (the section is then left out, as ProposedPlaces does).
 */
export async function publicVote(): Promise<{
  all: Round[];
  bound: Round | null;
  after: NonNullable<Awaited<ReturnType<typeof latestPin>>> | null;
} | null> {
  try {
    const [all, latest] = await Promise.all([rounds(), latestPin()]);
    const bound = all.find((r) => r.binding && r.pin_version !== null) ?? null;
    const after =
      bound && latest && latest.role !== "circle" && latest.id > Number(bound.pin_version)
        ? latest
        : null;
    return { all, bound, after };
  } catch (e) {
    console.error("vote: the rounds could not be read", e instanceof Error ? e.message : e);
    return null;
  }
}

/** The member's own ballots, for their export: their rankings and when, nothing of anyone else. */
export async function myBallots(memberId: string) {
  return pg()`
    select round_id, ranking, salt, ballot_sha256, ledger_seq, cast_at, changed_at, changes,
           key_address, key_signature, statement
      from asylon.vote_ballots where member_id = ${memberId} order by round_id`;
}

/**
 * The ballot behind one of the member's ledger entries, for its receipt, with the text it is signed
 * over when a key signed it; null if superseded.
 */
export async function ballotForEntry(
  memberId: string,
  seq: number,
): Promise<{
  round: number;
  ranking: string[][];
  salt: string;
  statement: string | null;
} | null> {
  const [b] = await pg()<
    { round_id: number; ranking: string[][]; salt: string; statement: string | null }[]
  >`
    select round_id, ranking, salt, statement from asylon.vote_ballots
     where member_id = ${memberId} and ledger_seq = ${seq}`;
  return b ? { round: b.round_id, ranking: b.ranking, salt: b.salt, statement: b.statement } : null;
}
