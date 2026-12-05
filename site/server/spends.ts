/**
 * The spend dossier in the database (migration 0020): each spend of the treasury recorded under the
 * resolution it carries out, an adopted decision with spend terms (migration 0019). A founding member
 * or the founder records a spend from its signed PSBT, before it is finalized; the register reads it
 * against the terms without the contract (lib/check.ts readRecord, since the treasury's descriptor
 * stays off any public host), keeps the transaction's id, the PSBT's SHA-256, the fee and who signed
 * by key fingerprint, and writes a `spend` ledger entry under no member. The public record of the
 * decision lists each spend; who recorded it, only the founding circle sees.
 */
import "server-only";
import { createHash } from "node:crypto";
import { readPsbt, readRecord } from "@/lib/check";
import { ROLL_STAGES } from "@/lib/consent";
import type { Network } from "@/lib/spends";
import { readTerms, termsHash } from "@/lib/terms";
import { audit } from "./audit";
import type { Viewer } from "./auth/viewer";
import { pg } from "./db";
import { appendEntry } from "./ledger";

export interface Spend {
  id: number;
  network: Network;
  txid: string;
  psbt_sha256: string;
  fee_sats: number;
  signers: string[];
  /** The recorder's display name, for the founding circle; null once their account is erased. */
  recorded_by: string | null;
  recorded_at: Date;
  ledger_seq: number;
}

/** The spends recorded under a resolution, oldest first. */
export async function spendsOf(roundId: number): Promise<Spend[]> {
  const rows = await pg()<
    (Omit<Spend, "fee_sats" | "ledger_seq"> & {
      fee_sats: string;
      ledger_seq: string;
    })[]
  >`
    select s.id::int as id, s.network, s.txid, s.psbt_sha256, s.fee_sats, s.signers,
           case when m.id is null then null
                else coalesce(nullif(m.display_name, ''), 'A member with no name yet') end
             as recorded_by,
           s.recorded_at, s.ledger_seq
      from asylon.treasury_spends s left join asylon.members m on m.id = s.recorded_by
     where s.round_id = ${roundId} order by s.recorded_at, s.id`;
  return rows.map((r) => ({
    ...r,
    fee_sats: Number(r.fee_sats),
    ledger_seq: Number(r.ledger_seq),
  }));
}

/** A PSBT's bytes as given: a file's bytes, or pasted base64 or hex decoded. */
function bytesOf(input: string | Uint8Array): Uint8Array {
  if (input instanceof Uint8Array) return input;
  const t = input.replace(/\s+/g, "");
  return /^70736274ff[0-9a-f]*$/i.test(t) ? Buffer.from(t, "hex") : Buffer.from(t, "base64");
}

type Result = { ok: true; message: string } | { ok: false; message: string };

/**
 * Records a spend under an adopted resolution, all or nothing: the round checked (adopted, with
 * terms), the recorder checked (at founding or resident now, or the founder), the PSBT read against
 * the terms, then the ledger entry, the row and an audit row. A transaction is recorded once.
 */
export async function recordSpend(
  by: Pick<Viewer, "memberId" | "actor" | "admin">,
  roundId: number,
  network: Network,
  input: string | Uint8Array,
): Promise<Result> {
  let psbt: ReturnType<typeof readPsbt>;
  try {
    psbt = readPsbt(input);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
  const psbtHash = createHash("sha256").update(bytesOf(input)).digest("hex");
  try {
    return await pg().begin(async (tx) => {
      const [m] = await tx<{ stage: string }[]>`
        select stage from asylon.members where id = ${by.memberId}`;
      if (!by.admin && !(ROLL_STAGES as readonly string[]).includes(m?.stage ?? ""))
        return {
          ok: false,
          message:
            "Spends are recorded by the founding circle: members at founding or resident, and the founder.",
        } as const;
      const [r] = await tx<{ outcome: string | null; terms: string | null }[]>`
        select outcome, terms from asylon.consent_rounds where id = ${roundId} for share`;
      if (!r) return { ok: false, message: "That proposal does not exist." } as const;
      if (!r.terms)
        return {
          ok: false,
          message: "That proposal carries no spend terms, so no spend is recorded under it.",
        } as const;
      if (r.outcome !== "adopted")
        return {
          ok: false,
          message: "Only an adopted resolution has spends recorded under it.",
        } as const;
      const terms = readTerms(r.terms);
      if (!terms.ok) throw new Error(`stored terms of ${roundId} do not read: ${terms.error}`);
      const read = readRecord(psbt, terms.terms);
      if (!read.ok)
        return {
          ok: false,
          message: `Nothing was recorded. ${read.problems.join(" ")}`,
        } as const;
      const { txid, fee, signers, others } = read.record;
      const [taken] = await tx<{ round_id: number }[]>`
        select round_id from asylon.treasury_spends where txid = ${txid}`;
      if (taken)
        return {
          ok: false,
          message: `That spend is recorded already, under proposal ${taken.round_id}.`,
        } as const;
      const entry = await appendEntry(tx, {
        kind: "spend",
        refId: `spend-${txid}`,
        memberId: null,
        record: {
          type: "spend_recorded",
          round: roundId,
          terms_sha256: termsHash(r.terms),
          network,
          txid,
          psbt_sha256: psbtHash,
          fee_sats: fee,
          signers: signers.join(", "),
        },
      });
      await tx`
        insert into asylon.treasury_spends
          (round_id, network, txid, psbt_sha256, fee_sats, signers, recorded_by, ledger_seq)
        values (${roundId}, ${network}, ${txid}, ${psbtHash}, ${fee}, ${signers}, ${by.memberId},
                ${entry.seq})`;
      await audit(
        { actor: by.actor, action: "spend.recorded", detail: { round: roundId, txid, network } },
        tx,
      );
      const rest = others.reduce((s, o) => s + o.sats, 0);
      return {
        ok: true,
        message: `Recorded ${txid.slice(0, 12)}... under proposal ${roundId}, signed by ${signers.length === 1 ? "one key" : `${signers.length} keys`}.${others.length ? ` Its ${others.length === 1 ? "one output" : `${others.length} outputs`} beyond the terms, ${rest.toLocaleString("en-US")} sats, ${others.length === 1 ? "is" : "are"} the change your reading in the spend checker confirmed.` : ""}`,
      } as const;
    });
  } catch (e) {
    console.error("spends: record failed", e instanceof Error ? e.message : e);
    return {
      ok: false,
      message: "The database refused the record, so nothing was written. Try again.",
    };
  }
}

/** The spends the member recorded, for their export. */
export async function mySpends(memberId: string) {
  return pg()`
    select round_id, network, txid, psbt_sha256, fee_sats, signers, recorded_at, ledger_seq
      from asylon.treasury_spends where recorded_by = ${memberId} order by recorded_at`;
}
