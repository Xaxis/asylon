import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/Crumbs";
import { ActionForm } from "@/components/portal/ActionForm";
import { TableScroll } from "@/components/TableScroll";
import { trails } from "@/lib/crumbs";
import { applyFor, isOpen, mover, STATUS_LABEL } from "@/lib/pathway";
import { formatAmount } from "@/lib/pledges";
import { CAPITAL, CRITERIA, RELOCATE, stageOf } from "@/lib/stages";
import { memberRecord, titleOf } from "@/server/admin";
import { standing } from "@/server/applications";
import { limitsOf } from "@/server/auth/limits";
import { isSettingsSteward } from "@/server/auth/stewards";
import { requireAdmin } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import styles from "../../admin.module.css";
import { Fact, Facts } from "../../Facts";
import { appoint } from "../../stewards/actions";
import { clearLimits, endSessions, erase } from "../actions";

export const metadata: Metadata = { title: "Admin: member" };
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});
const KIND: Record<string, string> = { capital: "Capital", dues: "Dues", labor: "Work" };
const label = <T extends Record<string, string>>(map: T, key: string) =>
  (map as Record<string, string>)[key] ?? key;

export default async function MemberRecord({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const r = await memberRecord(id);
  if (!r) notFound();
  const m = r.member;
  // Where they stand on this stage's steps, and who recorded a call or visit and when.
  const [st, marks] = await Promise.all([
    standing(m.id),
    pg()<{ mark: string; at: Date; by_email: string; note: string }[]>`
      select mark, at, by_email, note from asylon.member_marks where member_id = ${m.id}`,
  ]);
  const open = st.applications.find((a) => isOpen(a.status));
  // A member who joined with orangecheck and gave no address has no sign-in limits to clear.
  const limits = m.email ? await limitsOf(m.email) : [];
  const self = m.id === admin.memberId;
  const steward =
    m.email && isSettingsSteward(m.email)
      ? "By the site's settings"
      : r.appointedAt
        ? `Appointed ${day.format(r.appointedAt)}`
        : "No";

  return (
    <>
      <header>
        <Crumbs trail={trails.adminMember(m)} />
        <h1>{m.display_name || "No name yet"}</h1>
        <p className={`lede ${styles.wrapAny}`}>
          {m.email ?? `orangecheck only, ${m.did_oc ?? "no did:oc"}`} · {stageOf(m.stage).label} ·
          joined {day.format(m.created_at)}
        </p>
      </header>

      <div className={styles.grid}>
        <section className="panel stack" aria-labelledby="record">
          <h2 id="record">Record</h2>
          <Facts>
            <Fact label="Region, country">
              {[m.home_region, m.country].filter(Boolean).join(", ") || "Not given"}
            </Fact>
            <Fact label="Household">
              {m.household_adults} adult{m.household_adults === 1 ? "" : "s"},{" "}
              {m.household_children} child{m.household_children === 1 ? "" : "ren"}
            </Fact>
            <Fact label="Could move">{label(RELOCATE, m.relocate_window)}</Fact>
            <Fact label="Capital, as a band">{label(CAPITAL, m.capital_band)}</Fact>
            <Fact label="Hours a month">{m.hours_per_month}</Fact>
            <Fact label="Skills, Phase 0 items">
              {r.counts.skills}, {r.counts.checklist}
            </Fact>
            <Fact label="In the directory">{m.directory_opt_in ? "Yes" : "No"}</Fact>
            <Fact label="Notices by email">{m.email_updates ? "Yes" : "No"}</Fact>
            <Fact label="Steward">{steward}</Fact>
            <Fact label="Ledger entries">{r.counts.entries}</Fact>
          </Facts>
          {m.about ? <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{m.about}</p> : null}
          {steward === "No" ? (
            <details>
              <summary className="linkish">Appoint as a steward</summary>
              <ActionForm action={appoint} submit="Appoint" busy="Appointing…" quiet>
                <input type="hidden" name="member_id" value={m.id} />
                <label className="field">
                  <span>Note, for the record</span>
                  <input name="note" maxLength={500} required />
                </label>
                <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
                  They will decide applications and see every member&apos;s record. Remove them
                  again from <Link href="/members/admin/stewards">Appoint stewards</Link>.
                </p>
              </ActionForm>
            </details>
          ) : null}
        </section>

        <section className="panel stack" aria-labelledby="path">
          <h2 id="path">Path</h2>
          {open ? (
            <p style={{ margin: 0 }} data-open-application={open.status}>
              Applied to {applyFor(open.stage)} {day.format(open.created_at)}:{" "}
              {STATUS_LABEL[open.status].toLowerCase()}.{" "}
              <Link href="/members/stewards/applications">The queue</Link>
            </p>
          ) : null}
          {st.steps.length ? (
            <>
              <h3 style={{ fontSize: "1rem", margin: 0 }}>
                Steps for {stageOf(m.stage).label.toLowerCase()}:{" "}
                {st.steps.filter((q) => q.done).length} of {st.steps.length} done
              </h3>
              <ul className={styles.rows} data-steps="">
                {st.steps.map((q) => {
                  const k =
                    q.quest.evidence.kind === "steward"
                      ? marks.find((x) => x.mark === (q.quest.evidence as { mark: string }).mark)
                      : undefined;
                  return (
                    <li
                      key={q.quest.id}
                      data-quest={q.quest.id}
                      data-done={q.done ? "" : undefined}
                    >
                      <div className={styles.rowMain}>
                        <p className={styles.rowTitle}>
                          {q.done ? "Done: " : "Not yet: "}
                          {q.title}
                          {q.need > 1 && !q.done ? ` (${q.have} of ${q.need})` : ""}
                        </p>
                        {k ? (
                          <p className="muted" style={{ fontSize: "0.9rem" }}>
                            Recorded {when.format(k.at)} UTC by {k.by_email}
                            {k.note ? `: ${k.note}` : ""}
                          </p>
                        ) : q.quest.evidence.kind === "steward" ? (
                          <p style={{ fontSize: "0.9rem" }}>
                            <Link href="/members/stewards#calls">
                              Record it on the stewards page
                            </Link>
                          </p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <h3 style={{ fontSize: "1rem", margin: 0 }}>How they got here</h3>
            </>
          ) : null}
          {r.history.length ? (
            <ul className={styles.rows}>
              {r.history.map((h) => (
                <li key={`${h.at.toISOString()}-${h.to_stage}`}>
                  <div className={styles.rowMain}>
                    <p className={styles.rowTitle}>
                      {h.from_stage ? `${stageOf(h.from_stage).label} to ` : ""}
                      {stageOf(h.to_stage).label}
                    </p>
                    <p className="muted" style={{ fontSize: "0.9rem" }}>
                      {when.format(h.at)} UTC, by {mover(h.by_email)}
                    </p>
                    {h.criterion ? (
                      <p style={{ fontSize: "0.9rem" }}>
                        Criterion: {label(CRITERIA, h.criterion)}
                      </p>
                    ) : null}
                    {h.note ? <p style={{ fontSize: "0.9rem" }}>{h.note}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              Still where everyone starts: interested.
            </p>
          )}
        </section>
      </div>

      <section className="panel stack" aria-labelledby="signed">
        <h2 id="signed">Agreements, keys and pledges</h2>
        {r.signatures.length ? (
          <TableScroll label="Signatures">
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">Signed</th>
                  <th scope="col">As</th>
                  <th scope="col">When</th>
                </tr>
              </thead>
              <tbody>
                {r.signatures.map((s) => (
                  <tr key={`${s.doc_id}@${s.doc_version}`}>
                    <td>
                      {titleOf(s.doc_id, s.doc_version)}{" "}
                      <span className="muted">
                        ({s.doc_id} v{s.doc_version})
                      </span>
                      {s.key_address ? ", with a key" : ""}
                      {s.revoked_at ? `, withdrawn ${day.format(s.revoked_at)}` : ""}
                    </td>
                    <td>{s.signed_name}</td>
                    <td>{day.format(s.signed_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            Nothing signed yet.
          </p>
        )}
        {r.keys.length ? (
          <ul className={styles.rows}>
            {r.keys.map((k) => (
              <li key={k.address}>
                <div className={styles.rowMain}>
                  <p>
                    <code className={styles.wrapAny}>{k.address}</code>
                  </p>
                  <p className="muted" style={{ fontSize: "0.9rem" }}>
                    {k.label ? `${k.label}, ` : ""}
                    {k.network}, proven {day.format(k.verified_at)}
                    {k.revoked_at ? `, revoked ${day.format(k.revoked_at)}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            No Bitcoin keys proven.
          </p>
        )}
        {r.pledges.length ? (
          <ul className={styles.rows}>
            {r.pledges.map((p) => (
              <li key={`${p.created_at.toISOString()}-${p.kind}`}>
                <div className={styles.rowMain}>
                  <p>
                    {KIND[p.kind] ?? p.kind}: {formatAmount(p.amount, p.unit)}
                    {p.condition ? ` (condition: ${p.condition})` : ""}
                  </p>
                  <p className="muted" style={{ fontSize: "0.9rem" }}>
                    Pledged {day.format(p.created_at)}
                    {p.signed ? " (with a key)" : ""}
                    {p.withdrawn_at ? `, withdrawn ${day.format(p.withdrawn_at)}` : ""}
                  </p>
                </div>
                <span className={p.status === "active" ? "tag defend" : "tag"}>
                  {p.status === "active" ? "Active" : "Withdrawn"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            No pledges.
          </p>
        )}
      </section>

      <div className={styles.grid}>
        {self ? (
          <section className="panel stack" aria-labelledby="sessions">
            <h2 id="sessions">Sessions</h2>
            <p style={{ margin: 0 }}>
              This is you, signed in on {r.counts.sessions} browser
              {r.counts.sessions === 1 ? "" : "s"}. Your own sessions are on your Account page.
            </p>
          </section>
        ) : (
          <ActionForm
            action={endSessions}
            submit="End all sessions"
            busy="Signing out…"
            quiet
            className="panel stack"
          >
            <h2>Sessions</h2>
            <p style={{ margin: 0 }}>
              Signed in on {r.counts.sessions} browser{r.counts.sessions === 1 ? "" : "s"} now.
              Ending them all signs the member out everywhere, as when a device is lost, and revokes
              their access tokens.
            </p>
            <input type="hidden" name="member_id" value={m.id} />
            <label className="check">
              <input type="checkbox" name="confirm" required />
              <span>Sign them out everywhere</span>
            </label>
          </ActionForm>
        )}

        {m.email ? (
          <ActionForm
            action={clearLimits}
            submit="Clear sign-in limits"
            busy="Clearing…"
            quiet
            className="panel stack"
          >
            <h2>Sign-in limits</h2>
            <p style={{ margin: 0 }}>
              {limits.length
                ? `${limits.length} limit${limits.length === 1 ? "" : "s"} counting against this address now, the last ending ${when.format(
                    limits.reduce((a, b) => (a.reset_at > b.reset_at ? a : b)).reset_at,
                  )} UTC.`
                : "Nothing is counting against this address now."}
            </p>
            <input type="hidden" name="email" value={m.email} />
          </ActionForm>
        ) : null}
      </div>

      {self ? null : (
        <ActionForm
          action={erase}
          submit="Erase this member"
          busy="Erasing…"
          quiet
          className="panel stack danger"
        >
          <h2>Erase this member</h2>
          <p style={{ margin: 0 }}>
            What the privacy notice promises a member who deletes their account, done for them:
            their profile, skills, pledges, keys, signatures and sessions are deleted now. Their
            ledger entries keep only their hash, so others&apos; receipts in the same batch still
            verify; the content and salt of theirs are erased. It cannot be undone.
          </p>
          <input type="hidden" name="member_id" value={m.id} />
          {m.email ? (
            <label className="field">
              <span>Type their email address to confirm</span>
              <input name="confirm" type="email" autoComplete="off" required />
            </label>
          ) : (
            <label className="field">
              <span>They have no email address: type their member id ({m.id}) to confirm</span>
              <input name="confirm" type="text" autoComplete="off" required />
            </label>
          )}
        </ActionForm>
      )}
    </>
  );
}
