import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/portal/ActionForm";
import { RowForm } from "@/components/portal/RowForm";
import { TableScroll } from "@/components/TableScroll";
import { MESSAGES_NOTICE } from "@/lib/messages";
import { applyFor, STATUS_LABEL, type Status, stewardMarks } from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import { CRITERIA, STAGES, stageOf } from "@/lib/stages";
import { openCounts, stewardWork } from "@/server/applications";
import { requireSteward } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { open as messagesOpen, waitingOnStewards } from "@/server/messages";
import {
  changeStage,
  clearStep,
  postNotice,
  recordStep,
  sendNotice,
  takeDownNotice,
} from "./actions";

export const metadata: Metadata = { title: "Stewards" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export default async function Stewards({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; stage?: string | string[] }>;
}) {
  const viewer = await requireSteward();
  // The roll's filter, from the link: words to find in a name, an email or a region, and a stage.
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 100);
  const stage = STAGES.find((s) => s.id === sp.stage)?.id ?? "";
  const steps = stewardMarks(pathway());
  const [members, batches, apps, due, notices, [readers], messages, asked] = await Promise.all([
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
        marks: { mark: string; at: string; by: string; note: string }[];
        applied: { stage: string; status: Status } | null;
      }[]
    >`
      select m.id, m.email, m.display_name, m.stage, m.created_at, m.home_region,
             (select count(*) from asylon.member_skills s where s.member_id = m.id) as skills,
             (select count(*) from asylon.signatures g where g.member_id = m.id and g.revoked_at is null) as signed,
             (select count(*) from asylon.pledges p where p.member_id = m.id and p.status = 'active') as pledges,
             coalesce((select json_agg(json_build_object('mark', k.mark, 'at', k.at, 'by', k.by_email,
                                                         'note', k.note) order by k.at)
                         from asylon.member_marks k where k.member_id = m.id), '[]'::json) as marks,
             (select json_build_object('stage', a.stage, 'status', a.status) from asylon.applications a
               where a.member_id = m.id and a.status in ('pending', 'more_info')) as applied
        from asylon.members m order by m.created_at desc limit 500`,
    pg()<{ open: number; last: string | null; anchored: number | null }[]>`
      select (select count(*) from asylon.ledger_entries where batch_id is null) as open,
             (select max(id) from asylon.ledger_batches) as last,
             (select max(anchored_height) from asylon.ledger_batches) as anchored`,
    openCounts(),
    stewardWork(),
    // The latest notices, with the last email attempt for each from the audit log.
    pg()<
      {
        id: string;
        title: string;
        author: string;
        created_at: Date;
        emailed: { at: string; sent: number; of: number; stopped?: string } | null;
      }[]
    >`
      select n.id, n.title, n.author, n.created_at,
             (select a.detail || jsonb_build_object('at', a.at) from asylon.audit_log a
               where a.action = 'notice.emailed' and a.detail->>'id' = n.id
               order by a.at desc limit 1) as emailed
        from asylon.notices n order by n.created_at desc limit 10`,
    pg()<{ count: number }[]>`
      select count(*) from asylon.members
       where email_updates and email is not null and stage <> 'alumni'`,
    messagesOpen(),
    waitingOnStewards(),
  ]);
  const DAY = 86_400_000;
  // A notice can be emailed if it never was, or the rest of it today if a send stopped: a second
  // send within a day skips everyone already sent it.
  const sendable = notices.filter(
    (n) =>
      !n.emailed ||
      (n.emailed.sent < n.emailed.of && Date.now() - new Date(n.emailed.at).getTime() < DAY),
  );
  const ready = due.filter((d) => !d.recorded && d.ready).length;
  const open = due.filter((d) => !d.recorded).length;
  const counts = new Map<string, number>();
  for (const m of members) counts.set(m.stage, (counts.get(m.stage) ?? 0) + 1);
  const needle = q.toLocaleLowerCase();
  const shown = members.filter(
    (m) =>
      (!stage || m.stage === stage) &&
      (!needle ||
        [m.display_name, m.email, m.home_region].some((v) =>
          v?.toLocaleLowerCase().includes(needle),
        )),
  );
  const filtered = q !== "" || stage !== "";
  const ledger = batches[0];
  return (
    <>
      <header>
        <p className="label">Stewards</p>
        <h1>Stewarding</h1>
        <p className="lede">
          Every stage change and every step you record keeps your note, which the member can read in
          their own records. Each move is anchored on the ledger.
        </p>
      </header>

      <section className="panel stack" aria-labelledby="applications">
        <h2 id="applications">Waiting on the stewards</h2>
        <ul className="stack" style={{ margin: 0 }}>
          <li>
            {apps.pending
              ? `${apps.pending} application${apps.pending === 1 ? "" : "s"} waiting for a decision`
              : "No application is waiting for a decision"}
            {apps.more_info ? `, ${apps.more_info} waiting on the applicant` : ""}.{" "}
            <Link href="/members/stewards/applications">The queue</Link>
          </li>
          <li data-calls-ready={ready}>
            {open
              ? `${open} member${open === 1 ? "" : "s"} still to have a call or a visit recorded${ready ? `, ${ready} with nothing else left` : ""}.`
              : "No one is waiting on a call or a visit."}{" "}
            {open ? <Link href="#calls">Calls and visits</Link> : null}
          </li>
          {messages ? (
            <li data-asked={asked}>
              {asked
                ? `${asked} member${asked === 1 ? "" : "s"} waiting on an answer in Messages.`
                : "No member is waiting on an answer in Messages."}{" "}
              <Link href="/members/stewards/messages">Messages</Link>
            </li>
          ) : null}
        </ul>
      </section>

      <section className="panel stack" aria-labelledby="calls">
        <h2 id="calls">Calls and visits</h2>
        <p className="muted" style={{ margin: 0 }}>
          The steps only a steward can record, for each member whose stage asks for one. Arrange it
          with them by email{messages ? " or in Messages" : ""}, then record it here once it has
          happened. Those at the top have done everything else for their stage: this is all that
          stands before they can apply.
        </p>
        {due.length ? (
          <ul className="due-list">
            {due.map((d) => (
              <li
                key={`${d.id}:${d.mark}`}
                data-due={d.mark}
                data-member={d.email ?? d.id}
                data-ready={d.ready ? "" : undefined}
              >
                <div>
                  <p className="due-who">
                    <strong>{d.name || "No name yet"}</strong>{" "}
                    <span className="muted">{stageOf(d.stage).label.toLowerCase()}</span>
                  </p>
                  <p>
                    {d.title}:{" "}
                    {d.recorded
                      ? `recorded ${fmt.format(d.recorded.at)} by ${d.recorded.by === viewer.email ? "you" : d.recorded.by}.`
                      : d.ready
                        ? "everything else for their stage is done."
                        : `${d.done} of ${d.of} other steps done.`}
                  </p>
                  <p className="muted due-contact">
                    {d.email ? (
                      <a href={`mailto:${d.email}`}>{d.email}</a>
                    ) : messages ? (
                      <>
                        Joined with orangecheck and has no email:{" "}
                        <Link href={`/members/stewards/messages/${d.id}`}>write to them</Link>.
                      </>
                    ) : viewer.admin ? (
                      <>
                        Joined with orangecheck and has no email: until Messages opens, only a
                        notice reaches them. Messages opens when you publish privacy notice v
                        {MESSAGES_NOTICE} in <Link href="/members/admin/documents">Documents</Link>.
                      </>
                    ) : (
                      "Joined with orangecheck and has no email: until Messages opens, only a notice reaches them."
                    )}
                  </p>
                </div>
                {d.id === viewer.memberId && !viewer.admin ? (
                  <p className="muted due-form" data-own="">
                    This is you: another steward records it.
                  </p>
                ) : (
                  <RowForm
                    action={recordStep}
                    submit="Record it"
                    busy="Recording…"
                    open={!d.recorded}
                    className="stack due-form"
                  >
                    <input type="hidden" name="member_id" value={d.id} />
                    <input type="hidden" name="mark" value={d.mark} />
                    <input
                      name="note"
                      placeholder="When it happened, which they can read"
                      maxLength={500}
                      aria-label={`${d.title} with ${d.name || "this member"}: when it happened, which they can read`}
                    />
                  </RowForm>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ margin: 0 }}>No one is waiting on a call or a visit.</p>
        )}
      </section>

      <dl className="totals panel" style={{ marginTop: 0 }}>
        {STAGES.map((s) => (
          <div key={s.id}>
            <dt>
              <Link href={`/members/stewards?stage=${s.id}#members`}>{s.label}</Link>
            </dt>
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
        <search aria-label="Find a member">
          <form method="get" action="/members/stewards#members" className="roll-filter">
            <label className="field">
              <span>Name, email or region</span>
              <input type="search" name="q" defaultValue={q} autoComplete="off" maxLength={100} />
            </label>
            <label className="field">
              <span>Stage</span>
              <select name="stage" defaultValue={stage}>
                <option value="">Every stage</option>
                {STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="btn small">
              Find
            </button>
            {filtered ? <Link href="/members/stewards#members">Show everyone</Link> : null}
          </form>
        </search>
        <p className="muted" style={{ margin: 0 }} data-shown={shown.length}>
          {filtered
            ? `Showing ${shown.length} of ${members.length} members.`
            : `${members.length} member${members.length === 1 ? "" : "s"}.`}
        </p>
        {filtered && !shown.length ? (
          <p style={{ margin: 0 }} data-none="">
            No member matches. <Link href="/members/stewards#members">Show everyone</Link>.
          </p>
        ) : null}
        {shown.length ? (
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
                {shown.map((m) => (
                  <tr key={m.id} data-member-row={m.email ?? m.id}>
                    <td>
                      {viewer.admin ? (
                        <Link href={`/members/admin/members/${m.id}`}>
                          <strong>{m.display_name || "No name yet"}</strong>
                        </Link>
                      ) : (
                        <strong>{m.display_name || "No name yet"}</strong>
                      )}
                      <br />
                      <span className="muted" style={{ fontSize: "0.85rem" }}>
                        {m.email ?? "orangecheck, no email"}
                        {m.home_region ? ` · ${m.home_region}` : ""}
                        {messages && m.id !== viewer.memberId ? (
                          <>
                            {" · "}
                            <Link href={`/members/stewards/messages/${m.id}`}>Messages</Link>
                          </>
                        ) : null}
                      </span>
                    </td>
                    <td>{fmt.format(m.created_at)}</td>
                    <td className="num">
                      {m.skills} · {m.signed} · {m.pledges}
                    </td>
                    <td>
                      <p style={{ margin: 0 }}>{stageOf(m.stage).label}</p>
                      {m.applied ? null : m.id === viewer.memberId && !viewer.admin ? (
                        <p className="muted" style={{ margin: "0.35rem 0 0", fontSize: "0.85rem" }}>
                          This is you: another steward moves you and records your steps.
                        </p>
                      ) : (
                        <details>
                          <summary className="linkish">Change stage</summary>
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
                            <select
                              name="criterion"
                              defaultValue=""
                              aria-label="Criterion"
                              required
                            >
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
                              placeholder="Why, which they can read"
                              maxLength={500}
                              aria-label="Why, which they can read"
                            />
                            <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
                              {m.id === viewer.memberId
                                ? "This is you. As the founder you may move yourself; it goes on the ledger like any other move. "
                                : ""}
                              They are not emailed: an application tells them by email, a move made
                              here does not, so tell them yourself.
                            </p>
                          </ActionForm>
                        </details>
                      )}
                      {m.applied ? (
                        <p style={{ margin: "0.35rem 0 0", fontSize: "0.85rem" }}>
                          <Link href="/members/stewards/applications">
                            Applied to {applyFor(m.applied.stage)}
                          </Link>
                          : {STATUS_LABEL[m.applied.status].toLowerCase()}. Their application
                          decides the move.
                        </p>
                      ) : null}
                    </td>
                    <td>
                      {steps.map((k) => {
                        const own = m.id === viewer.memberId && !viewer.admin;
                        const r = m.marks.find((x) => x.mark === k.mark);
                        if (!r) return null;
                        return (
                          <div key={k.mark} data-mark={k.mark}>
                            <p style={{ margin: 0 }}>
                              {k.title}{" "}
                              <span className="muted" style={{ fontSize: "0.85rem" }}>
                                {fmt.format(new Date(r.at))}, by {r.by}
                                {r.note ? `: ${r.note}` : ""}
                              </span>
                            </p>
                            {own ? null : (
                              <details>
                                <summary className="linkish">Recorded in error?</summary>
                                <ActionForm
                                  action={clearStep}
                                  submit="Clear it"
                                  busy="Clearing…"
                                  quiet
                                  className="stack stage-form"
                                >
                                  <input type="hidden" name="member_id" value={m.id} />
                                  <input type="hidden" name="mark" value={k.mark} />
                                  <label className="check">
                                    <input type="checkbox" name="confirm" required />
                                    <span>
                                      Clear &ldquo;{k.title}&rdquo; for{" "}
                                      {m.display_name || "this member"}: it shows as not done again
                                    </span>
                                  </label>
                                </ActionForm>
                              </details>
                            )}
                          </div>
                        );
                      })}
                      {!(m.id === viewer.memberId && !viewer.admin) &&
                      steps.some((k) => !m.marks.some((x) => x.mark === k.mark)) ? (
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
                                .filter((k) => !m.marks.some((x) => x.mark === k.mark))
                                .map((k) => (
                                  <option key={k.mark} value={k.mark}>
                                    {k.title}
                                  </option>
                                ))}
                            </select>
                            <input
                              name="note"
                              placeholder="When it happened, which they can read"
                              maxLength={500}
                              aria-label="When it happened, which they can read"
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
        ) : null}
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
          <span>
            Also email it now to the {readers?.count ?? 0} member
            {readers?.count === 1 ? "" : "s"} who asked for notices. Email cannot be unsent.
          </span>
        </label>
      </ActionForm>

      <section className="panel stack" aria-labelledby="notices">
        <h2 id="notices">Recent notices</h2>
        <p className="muted" style={{ margin: 0 }}>
          Members' home pages show the latest three.
        </p>
        {notices.length ? (
          <ul className="due-list">
            {notices.map((n, i) => (
              <li key={n.id} data-notice={n.id}>
                <div>
                  <p className="due-who">
                    <strong>{n.title}</strong>
                    {i < 3 ? <span className="muted"> · on home pages</span> : null}
                  </p>
                  <p className="muted due-contact">
                    {fmt.format(n.created_at)}, by {n.author}.{" "}
                    {!n.emailed
                      ? "Not emailed."
                      : n.emailed.sent < n.emailed.of
                        ? `Email stopped after ${n.emailed.sent} of ${n.emailed.of}.`
                        : `Emailed to ${n.emailed.sent} member${n.emailed.sent === 1 ? "" : "s"}.`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ margin: 0 }}>No notices yet.</p>
        )}
        {sendable.length ? (
          <details>
            <summary className="linkish">Email a notice</summary>
            <ActionForm
              action={sendNotice}
              submit="Send it"
              busy="Sending…"
              quiet
              className="stack due-form"
            >
              <select name="notice" defaultValue="" aria-label="Notice to email" required>
                <option value="" disabled>
                  The notice
                </option>
                {sendable.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                    {n.emailed ? " (the rest)" : ""}
                  </option>
                ))}
              </select>
              <label className="check">
                <input type="checkbox" name="confirm" required />
                <span>
                  Email it now to the {readers?.count ?? 0} member
                  {readers?.count === 1 ? "" : "s"} who asked for notices, less anyone already sent
                  it today. Email cannot be unsent.
                </span>
              </label>
            </ActionForm>
          </details>
        ) : null}
        {notices.length ? (
          <details>
            <summary className="linkish">Take a notice down</summary>
            <ActionForm
              action={takeDownNotice}
              submit="Take it down"
              busy="Taking it down…"
              quiet
              className="stack due-form"
            >
              <select name="notice" defaultValue="" aria-label="Notice to take down" required>
                <option value="" disabled>
                  The notice
                </option>
                {notices.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title} ({fmt.format(n.created_at)})
                  </option>
                ))}
              </select>
              <label className="check">
                <input type="checkbox" name="confirm" required />
                <span>
                  Take it off members' home pages now. Email already sent stays sent; the audit log
                  keeps its text.
                </span>
              </label>
            </ActionForm>
          </details>
        ) : null}
      </section>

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
