import type { Metadata } from "next";
import { ActionForm } from "@/components/portal/ActionForm";
import { TableScroll } from "@/components/TableScroll";
import { CRITERIA, STAGES, stageOf } from "@/lib/stages";
import { requireSteward } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { changeStage, postNotice } from "./actions";

export const metadata: Metadata = { title: "Stewards" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export default async function Stewards() {
  await requireSteward();
  const [members, batches] = await Promise.all([
    pg()<
      {
        id: string;
        email: string;
        display_name: string;
        stage: string;
        created_at: Date;
        home_region: string;
        skills: number;
        signed: number;
        pledges: number;
      }[]
    >`
      select m.id, m.email, m.display_name, m.stage, m.created_at, m.home_region,
             (select count(*) from asylon.member_skills s where s.member_id = m.id) as skills,
             (select count(*) from asylon.signatures g where g.member_id = m.id and g.revoked_at is null) as signed,
             (select count(*) from asylon.pledges p where p.member_id = m.id and p.status = 'active') as pledges
        from asylon.members m order by m.created_at desc limit 500`,
    pg()<{ open: number; last: string | null; anchored: number | null }[]>`
      select (select count(*) from asylon.ledger_entries where batch_id is null) as open,
             (select max(id) from asylon.ledger_batches) as last,
             (select max(anchored_height) from asylon.ledger_batches) as anchored`,
  ]);
  const counts = new Map<string, number>();
  for (const m of members) counts.set(m.stage, (counts.get(m.stage) ?? 0) + 1);
  const ledger = batches[0];
  return (
    <>
      <header>
        <p className="label">Stewards</p>
        <h1>Stewarding</h1>
        <p className="lede">
          Every stage change is recorded with your note and anchored on the ledger.
        </p>
      </header>

      <dl className="totals panel" style={{ marginTop: 0 }}>
        {STAGES.map((s) => (
          <div key={s.id}>
            <dt>{s.label}</dt>
            <dd>{counts.get(s.id) ?? 0}</dd>
          </div>
        ))}
      </dl>

      <section className="panel stack" aria-labelledby="members">
        <h2 id="members">Members</h2>
        <p className="muted">
          Every move names the written criterion it rests on, the same for everyone. Fit or
          compatibility is never a reason: the law on who may join covers it, in Uruguay and New
          Zealand as in the United States.
        </p>
        <TableScroll label="Stewards table">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Member</th>
                <th scope="col">Joined</th>
                <th scope="col">Skills, signed, pledges</th>
                <th scope="col">Stage</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>
                    <strong>{m.display_name || "No name yet"}</strong>
                    <br />
                    <span className="muted" style={{ fontSize: "0.85rem" }}>
                      {m.email}
                      {m.home_region ? ` · ${m.home_region}` : ""}
                    </span>
                  </td>
                  <td>{fmt.format(m.created_at)}</td>
                  <td className="num">
                    {m.skills} · {m.signed} · {m.pledges}
                  </td>
                  <td>
                    <details>
                      <summary className="linkish">{stageOf(m.stage).label}</summary>
                      <ActionForm
                        action={changeStage}
                        submit="Move"
                        busy="Moving…"
                        quiet
                        className="stack stage-form"
                      >
                        <input type="hidden" name="member_id" value={m.id} />
                        <select name="stage" defaultValue={m.stage} aria-label="New stage">
                          {STAGES.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                        <select name="criterion" defaultValue="" aria-label="Criterion" required>
                          <option value="" disabled>
                            The written criterion it rests on
                          </option>
                          {Object.entries(CRITERIA).map(([id, label]) => (
                            <option key={id} value={id}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <input
                          name="note"
                          placeholder="Why, for the record"
                          maxLength={500}
                          aria-label="Note"
                        />
                      </ActionForm>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </section>

      <ActionForm action={postNotice} submit="Post notice" busy="Posting…" className="panel stack">
        <h2>Post a notice</h2>
        <label className="field">
          <span>Title</span>
          <input name="title" maxLength={140} required />
        </label>
        <label className="field">
          <span>Notice</span>
          <textarea name="body" rows={6} maxLength={6000} required />
        </label>
        <label className="check">
          <input type="checkbox" name="email" />
          <span>Also email it to members who asked for notices</span>
        </label>
      </ActionForm>

      <section className="panel">
        <h2>Ledger</h2>
        <p style={{ marginBottom: 0 }}>
          {ledger?.open ?? 0} entr{ledger?.open === 1 ? "y" : "ies"} waiting for tonight&apos;s
          batch. Last batch: {ledger?.last ?? "none yet"}. Highest anchored block:{" "}
          {ledger?.anchored ? ledger.anchored.toLocaleString("en-US") : "none yet"}.
        </p>
      </section>
    </>
  );
}
