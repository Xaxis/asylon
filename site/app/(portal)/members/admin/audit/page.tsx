import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { trails } from "@/lib/crumbs";
import { applyFor, stewardMarks } from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import { SETTING_LABELS, type SettingKey } from "@/lib/settings";
import { CRITERIA, stageOf } from "@/lib/stages";
import { requireAdmin } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import styles from "../admin.module.css";

export const metadata: Metadata = { title: "Admin: audit" };
export const dynamic = "force-dynamic";

const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

interface Row {
  id: number;
  at: Date;
  actor: string | null;
  action: string;
  detail: Record<string, unknown> | null;
  member_id: string | null;
  member: string | null;
}

const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));
const count = (v: unknown, one: string, many = `${one}s`) =>
  `${s(v)} ${Number(v) === 1 ? one : many}`;
const list = (v: unknown) => (Array.isArray(v) ? v : []);
/** Names the access token an act came through, when it came through the MCP server. */
const via = (d: Record<string, unknown>) =>
  d.via === "mcp" ? `, through the token "${s(d.token)}"` : "";

/** A step a steward records, by its title. */
const mark = (v: unknown) => stewardMarks(pathway()).find((m) => m.mark === v)?.title ?? s(v);
/** A setting by the name the Settings page gives it. */
const setting = (v: unknown) => SETTING_LABELS[s(v) as SettingKey] ?? s(v);

/** What each recorded action did, in a line. */
function what(r: Row): string {
  const d = r.detail ?? {};
  switch (r.action) {
    case "admin.document_published":
      return `Published ${s(d.id)} v${s(d.version)}`;
    case "admin.ledger_sealed":
      return d.batch
        ? `Sealed batch ${s(d.batch)} of ${count(d.leafCount, "entry", "entries")}`
        : "Sealed: nothing was waiting";
    case "admin.ledger_stamped":
      return `Stamped and upgraded proofs: ${list(d.upgraded).length} upgraded, ${list(d.anchored).length} anchored`;
    case "admin.steward_appointed":
      return "Appointed a steward";
    case "admin.steward_removed":
      return "Removed a steward";
    case "admin.sessions_ended":
      return d.tokens
        ? `Ended ${count(d.count, "session")} and revoked ${count(d.tokens, "access token")}`
        : `Ended ${count(d.count, "session")}`;
    case "admin.token_revoked":
      return `Revoked the access token "${s(d.name)}"`;
    case "admin.proposal_feature":
      return `Featured the proposed place ${s(d.name)}${via(d)}`;
    case "admin.proposal_unfeature":
      return `Took ${s(d.name)} off the site${via(d)}`;
    case "admin.proposal_research":
      return `Handed ${s(d.name)} to research${via(d)}`;
    case "admin.proposal_score":
      return `Marked ${s(d.name)} scored as ${s(d.region)}${via(d)}`;
    case "admin.proposal_decline":
      return `Declined the proposed place ${s(d.name)}${via(d)}`;
    case "admin.limits_cleared":
      return `Cleared ${count(d.count, "sign-in limit")} on ${s(d.email)}`;
    case "admin.member_erased":
      return "Erased a member";
    case "admin.setting_saved":
      return d.value === null
        ? `Put "${setting(d.key)}" back to its published default (version ${s(d.version)})`
        : `Saved "${setting(d.key)}" (version ${s(d.version)})`;
    case "member.stage":
      return `Moved a member to ${stageOf(s(d.to)).label}`;
    case "notice.posted":
      return `Posted a notice: ${s(d.title)}`;
    case "notice.emailed":
      return Number(d.sent) < Number(d.of)
        ? `Emailed a notice to ${s(d.sent)} of ${s(d.of)}, then stopped: ${s(d.stopped)}`
        : `Emailed a notice to ${count(d.sent, "member")}`;
    case "notice.removed":
      return `Took down the notice ${s(d.title)}`;
    case "application.asked":
      return `Asked about an application to ${applyFor(s(d.stage))}${via(d)}`;
    case "application.approved":
      return `Accepted an application to ${applyFor(s(d.stage))}${via(d)}`;
    case "application.declined":
      return `Declined an application to ${applyFor(s(d.stage))}${via(d)}`;
    case "message.sent":
      return "Wrote to a member in Messages";
    case "member.mark_recorded":
      return `Recorded: ${mark(d.mark)}`;
    case "member.mark_cleared":
      return d.by
        ? `Cleared: ${mark(d.mark)}, which ${s(d.by)} had recorded ${when.format(new Date(s(d.recorded)))} UTC`
        : `Cleared: ${mark(d.mark)}`;
    default:
      return r.action;
  }
}

export default async function Audit() {
  await requireAdmin();
  // Actions taken by the admin and the stewards; sign-ins and members' own changes are left out.
  const rows = await pg()<Row[]>`
    select a.id, a.at, a.actor, a.action, a.detail,
           m.id as member_id, coalesce(nullif(m.display_name, ''), m.email, m.id) as member
      from asylon.audit_log a
      left join asylon.members m on m.id = a.detail->>'memberId'
     where a.action like 'admin.%' or a.action like 'notice.%'
        or a.action in ('member.mark_recorded', 'member.mark_cleared', 'message.sent',
                        'application.asked', 'application.approved', 'application.declined')
        or (a.action = 'member.stage' and a.actor is distinct from 'system')
     order by a.at desc, a.id desc
     limit 100`;
  return (
    <>
      <header>
        <Crumbs trail={trails.admin("/members/admin/audit")} />
        <h1>Audit</h1>
        <p className="lede">
          The last 100 things the admin and the stewards did, newest first. Sign-ins and
          members&apos; own changes are recorded too, but not shown here.
        </p>
      </header>

      <section className="panel" aria-labelledby="actions">
        <h2 id="actions">Actions</h2>
        {rows.length ? (
          <ol className={styles.rows}>
            {rows.map((r) => {
              const d = r.detail ?? {};
              const note = s(d.note);
              const criterion = s(d.criterion);
              return (
                <li key={r.id} data-action={r.action}>
                  <div className={styles.rowMain}>
                    <p className={styles.rowTitle}>{what(r)}</p>
                    {r.member_id ? (
                      <p>
                        <Link href={`/members/admin/members/${r.member_id}`}>{r.member}</Link>
                      </p>
                    ) : d.memberId ? (
                      <p className="muted">A member no longer here</p>
                    ) : null}
                    {criterion ? (
                      <p className="muted" style={{ fontSize: "0.9rem" }}>
                        Criterion: {(CRITERIA as Record<string, string>)[criterion] ?? criterion}
                      </p>
                    ) : null}
                    {note ? <p style={{ fontSize: "0.9rem" }}>{note}</p> : null}
                    <p className={`muted ${styles.wrapAny}`} style={{ fontSize: "0.85rem" }}>
                      {r.actor ?? "Unknown"} · {when.format(r.at)} UTC
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            Nothing yet.
          </p>
        )}
      </section>
    </>
  );
}
