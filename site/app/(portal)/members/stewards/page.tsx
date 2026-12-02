import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/portal/ActionForm";
import { TableScroll } from "@/components/TableScroll";
import { applyFor, STATUS_LABEL, type Status, stewardMarks } from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import { CRITERIA, STAGES, stageOf } from "@/lib/stages";
import { openCounts } from "@/server/applications";
import { requireSteward } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { changeStage, clearStep, postNotice, recordStep } from "./actions";

export const metadata: Metadata = { title: "Stewards" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export default async function Stewards() {
  await requireSteward();
  const steps = stewardMarks(pathway());
  const [members, batches, apps] = await Promise.all([
    pg()<
      {
        id: string;
        email: string | null;
        display_name: string;
        stage: string;
        created_at: Date;
        home_region: string;
        skills: number;
        signed: number;
        pledges: number;
        marks: string[];
        applied: { stage: string; status: Status } | null;
      }[]
    >`
      select m.id, m.email, m.display_name, m.stage, m.created_at, m.home_region,
             (select count(*) from asylon.member_skills s where s.member_id = m.id) as skills,
             (select count(*) from asylon.signatures g where g.member_id = m.id and g.revoked_at is null) as signed,
             (select count(*) from asylon.pledges p where p.member_id = m.id and p.status = 'active') as pledges,
             array(select mark from asylon.member_marks k where k.member_id = m.id order by k.at) as marks,
             (select json_build_object('stage', a.stage, 'status', a.status) from asylon.applications a
               where a.member_id = m.id and a.status in ('pending', 'more_info')) as applied
        from asylon.members m order by m.created_at desc limit 500`,
    pg()<{ open: number; last: string | null; anchored: number | null }[]>`
      select (select count(*) from asylon.ledger_entries where batch_id is null) as open,
             (select max(id) from asylon.ledger_batches) as last,
             (select max(anchored_height) from asylon.ledger_batches) as anchored`,
    openCounts(),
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

      <section className="panel" aria-labelledby="applications">
        <h2 id="applications">Applications</h2>
        <p style={{ margin: 0 }}>
          {apps.pending
            ? `${apps.pending} waiting for a decision`
            : "Nothing is waiting for a decision"}
          {apps.more_info ? `, ${apps.more_info} waiting on the applicant` : ""}.{" "}
          <Link href="/members/stewards/applications">The queue</Link>
        </p>
      </section>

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
          compatibility is never a reason. The law where the land lies governs who may join: in
          Uruguay the co-operatives law and the law against discrimination, in New Zealand the Human
          Rights Act, and in the United States the Fair Housing Act and the state&apos;s own fair
          housing law.
        </p>
        <TableScroll label="Stewards table">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Member</th>
                <th scope="col">Joined</th>
                <th scope="col">Skills, signed, pledges</th>
                <th scope="col">Stage</th>
                <th scope="col">Steps a steward records</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>
                    <strong>{m.display_name || "No name yet"}</strong>
                    <br />
                    <span className="muted" style={{ fontSize: "0.85rem" }}>
                      {m.email ?? "orangecheck, no email"}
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
                        <select
                          key={m.stage}
                          name="stage"
                          defaultValue={m.stage}
                          aria-label="New stage"
                        >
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
                    {m.applied ? (
                      <p style={{ margin: "0.35rem 0 0", fontSize: "0.85rem" }}>
                        <Link href="/members/stewards/applications">
                          Applied to {applyFor(m.applied.stage)}
                        </Link>
                        : {STATUS_LABEL[m.applied.status].toLowerCase()}
                      </p>
                    ) : null}
                  </td>
                  <td>
                    {steps
                      .filter((k) => m.marks.includes(k.mark))
                      .map((k) => (
                        <ActionForm
                          key={k.mark}
                          action={clearStep}
                          submit="Clear"
                          busy="Clearing…"
                          quiet
                          className="stack stage-form"
                        >
                          <p style={{ margin: 0 }} data-mark={k.mark}>
                            {k.title}
                          </p>
                          <input type="hidden" name="member_id" value={m.id} />
                          <input type="hidden" name="mark" value={k.mark} />
                        </ActionForm>
                      ))}
                    {steps.some((k) => !m.marks.includes(k.mark)) ? (
                      <details>
                        <summary className="linkish">Record a step</summary>
                        <ActionForm
                          action={recordStep}
                          submit="Record"
                          busy="Recording…"
                          quiet
                          className="stack stage-form"
                        >
                          <input type="hidden" name="member_id" value={m.id} />
                          <select name="mark" defaultValue="" aria-label="Step" required>
                            <option value="" disabled>
                              The step they took
                            </option>
                            {steps
                              .filter((k) => !m.marks.includes(k.mark))
                              .map((k) => (
                                <option key={k.mark} value={k.mark}>
                                  {k.title}
                                </option>
                              ))}
                          </select>
                          <input
                            name="note"
                            placeholder="When, for the record"
                            maxLength={500}
                            aria-label="Step note"
                          />
                        </ActionForm>
                      </details>
                    ) : null}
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
