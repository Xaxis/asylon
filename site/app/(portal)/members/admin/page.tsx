import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { ActionForm } from "@/components/portal/ActionForm";
import { TableScroll } from "@/components/TableScroll";
import { SITE } from "@/lib/site";
import { STAGES } from "@/lib/stages";
import { overview, register } from "@/server/admin";
import { openCounts } from "@/server/applications";
import { requireAdmin } from "@/server/auth/viewer";
import { formatAmount } from "@/server/pledges";
import { sealNow, stampNow } from "./actions";
import styles from "./admin.module.css";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});
const KIND: Record<string, string> = { capital: "Capital", dues: "Dues", labor: "Work" };
const n = (x: number) => x.toLocaleString("en-US");
const plural = (x: number, one: string, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;

export default async function Admin() {
  await requireAdmin();
  const [o, docs, apps] = await Promise.all([overview(), register(), openCounts()]);
  const l = o.ledger;
  const unpublished = docs.filter((d) => d.state === "unpublished");
  const changed = docs.filter((d) => d.state === "changed");
  return (
    <>
      <header>
        <p className="label">Admin</p>
        <h1>The portal at a glance</h1>
        <p className="lede">
          For the founder alone. Every change made from these pages is written to the audit log.
        </p>
      </header>

      <section className="panel" aria-labelledby="members">
        <h2 id="members">Members</h2>
        <p className="muted">
          {plural(o.members.total, "member")}: {n(o.members.week)} new in the last 7 days,{" "}
          {n(o.members.month)} in the last 30.{" "}
          <Link href="/members/admin/members">Every member</Link>
        </p>
        <dl className="totals">
          {STAGES.map((s) => (
            <div key={s.id}>
              <dt>{s.label}</dt>
              <dd>{n(o.members.byStage[s.id] ?? 0)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="panel" aria-labelledby="applications">
        <h2 id="applications">Applications</h2>
        <p style={{ margin: 0 }} data-pending={apps.pending}>
          {apps.pending
            ? `${plural(apps.pending, "application")} waiting for a decision`
            : "No application is waiting for a decision"}
          {apps.more_info ? `, ${n(apps.more_info)} waiting on the applicant` : ""}.{" "}
          <Link href="/members/admin/applications">The queue</Link>
        </p>
      </section>

      <div className={styles.grid}>
        <section className="panel stack" aria-labelledby="agreements">
          <h2 id="agreements">Agreements and keys</h2>
          {o.signatures.length ? (
            <TableScroll label="Signatures by document">
              <table className="data">
                <thead>
                  <tr>
                    <th scope="col">Document</th>
                    <th scope="col" className="r">
                      Signed
                    </th>
                    <th scope="col" className="r">
                      Withdrawn
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {o.signatures.map((s) => (
                    <tr key={`${s.doc_id}@${s.doc_version}`}>
                      <td>
                        {s.doc_id} v{s.doc_version}
                      </td>
                      <td className="num r">{n(s.signed)}</td>
                      <td className="num r">{n(s.withdrawn)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          ) : (
            <p className="muted">No one has signed anything yet.</p>
          )}
          <p style={{ margin: 0 }}>
            {plural(o.keys.keys, "Bitcoin key")} proven, by {plural(o.keys.members, "member")}.
          </p>
          <p style={{ margin: 0 }} data-unpublished={unpublished.length}>
            {unpublished.length
              ? `Not yet published: ${unpublished.map((d) => `${d.id} v${d.version}`).join(", ")}. `
              : "Every version in agreements/ is published. "}
            <Link href="/members/admin/documents">Documents</Link>
          </p>
          {changed.length ? (
            <p className="form-error" style={{ margin: 0 }}>
              Changed after publishing: {changed.map((d) => `${d.id} v${d.version}`).join(", ")}.
              Publishing stops until each is restored.
            </p>
          ) : null}
        </section>

        <section className="panel stack" aria-labelledby="pledges">
          <h2 id="pledges">Pledges</h2>
          <p className="muted">
            {plural(o.pledges.count, "active pledge")} from {plural(o.pledges.members, "member")}.
            Totals as members stated them: indications of intent, not money.
          </p>
          {o.pledges.totals.length ? (
            <dl className={styles.facts}>
              {o.pledges.totals.map((t) => (
                <Fragment key={`${t.kind}-${t.unit}`}>
                  <dt>
                    {KIND[t.kind] ?? t.kind} ({plural(t.count, "pledge")})
                  </dt>
                  <dd>{formatAmount(t.amount, t.unit)}</dd>
                </Fragment>
              ))}
            </dl>
          ) : null}
        </section>

        <section className="panel stack" aria-labelledby="ledger">
          <h2 id="ledger">Ledger</h2>
          <dl className={styles.facts}>
            <dt>Entries waiting for a batch</dt>
            <dd>{n(l.open)}</dd>
            <dt>Last batch</dt>
            <dd className={styles.wrapAny}>
              {l.lastBatch && l.lastBatchAt
                ? `${l.lastBatch}, ${when.format(l.lastBatchAt)} UTC`
                : "None yet"}
            </dd>
            <dt>Last anchored block</dt>
            <dd>
              {l.lastAnchored !== null ? (
                <a href={`https://mempool.space/block/${l.lastAnchored}`}>{n(l.lastAnchored)}</a>
              ) : (
                "None yet"
              )}
            </dd>
            <dt>Proofs still pending</dt>
            <dd>{n(l.pending)}</dd>
            <dt>Batches with no proof yet</dt>
            <dd>{n(l.unstamped)}</dd>
          </dl>
          <p className="muted" style={{ margin: 0 }}>
            The daily run does both of these on its own. Each is recorded in the audit log.
          </p>
          <div className={styles.actions}>
            <ActionForm action={sealNow} submit="Seal a batch now" busy="Sealing…" quiet />
            <ActionForm
              action={stampNow}
              submit="Stamp and upgrade proofs now"
              busy="Asking the calendars…"
              quiet
            />
          </div>
        </section>

        <section className="panel stack" aria-labelledby="running">
          <h2 id="running">Running</h2>
          <dl className={styles.facts}>
            <dt>Sign-in mail</dt>
            <dd>{o.mail ? "Configured" : "Not configured"}</dd>
            <dt>Notices posted</dt>
            <dd>{n(o.notices.count)}</dd>
            <dt>Last notice</dt>
            <dd>{o.notices.last ? day.format(o.notices.last) : "None yet"}</dd>
            <dt>This build</dt>
            <dd>
              {/^[0-9a-f]{7,40}$/.test(o.build) ? (
                <a href={`${SITE.repo}/commit/${o.build}`}>
                  <code>{o.build}</code>
                </a>
              ) : (
                <code>{o.build}</code>
              )}
            </dd>
          </dl>
          {o.mail ? null : (
            <p className="muted" style={{ margin: 0 }}>
              Without a Resend key, sign-in on the live site answers that mail is not set up.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
