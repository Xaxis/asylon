import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { PointMap } from "@/components/PointMap";
import { RowForm } from "@/components/portal/RowForm";
import { trails } from "@/lib/crumbs";
import { pointReport } from "@/lib/point";
import { countryName, type Decision, STATUS_LABEL, TRANSITIONS } from "@/lib/proposals";
import { requireAdmin } from "@/server/auth/viewer";
import { allProposals, type ProposalWithProposer } from "@/server/proposals";
import styles from "../admin.module.css";
import { decideProposal } from "./actions";

export const metadata: Metadata = { title: "Admin: candidates" };
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

/** Each decision the founder may take here, its button and what the reason field is for. */
const ACTIONS: {
  decision: Exclude<Decision, "withdraw">;
  submit: string;
  busy: string;
  field: string;
  hint: string;
}[] = [
  {
    decision: "feature",
    submit: "Feature on the site",
    busy: "Featuring…",
    field: "Public reason",
    hint: "Shown on /location with the place. Why it is worth a look, in your words.",
  },
  {
    decision: "research",
    submit: "Hand to research",
    busy: "Handing…",
    field: "Note for research",
    hint: "Where to start. Then run scripts/pull-proposals.ts.",
  },
  {
    decision: "score",
    submit: "Mark scored",
    busy: "Marking…",
    field: "Region id",
    hint: "The id in data/regions.csv, once pnpm data has scored it and it is deployed.",
  },
  {
    decision: "unfeature",
    submit: "Take off the site",
    busy: "Taking off…",
    field: "Why (for the proposer, not the public)",
    hint: "It goes back to proposed.",
  },
  {
    decision: "decline",
    submit: "Decline",
    busy: "Declining…",
    field: "Why (for the proposer, not the public)",
    hint: "The proposer sees it; the public never does.",
  },
];

function Candidate({ p }: { p: ProposalWithProposer }) {
  const report = pointReport(p);
  const open = ACTIONS.filter((a) => TRANSITIONS[a.decision].from.includes(p.status));
  return (
    <article
      className="panel stack"
      id={p.id}
      data-candidate={p.id}
      aria-labelledby={`${p.id}-name`}
    >
      <div className={styles.grid}>
        <div className="stack">
          <h2 id={`${p.id}-name`} style={{ margin: 0 }}>
            {p.name}{" "}
            <span className={p.status === "proposed" ? "tag" : "tag defend"}>
              {STATUS_LABEL[p.status]}
            </span>
          </h2>
          <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
            {countryName(p.country) ?? p.country} · {p.lat.toFixed(4)}, {p.lon.toFixed(4)} ·
            proposed {day.format(p.created_at)} by{" "}
            {p.proposer_id ? (
              <Link href={`/members/admin/members/${p.proposer_id}`}>
                {p.proposer_name ?? "a member with no name yet"}
              </Link>
            ) : (
              "a member no longer here"
            )}
          </p>
          <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{p.why}</p>
          {p.sources.length ? (
            <ul style={{ margin: 0 }}>
              {p.sources.map((s) => (
                <li key={s.url} style={{ overflowWrap: "anywhere" }}>
                  <a href={s.url} rel="noopener noreferrer nofollow" target="_blank">
                    {s.url}
                  </a>
                  : {s.says}
                </li>
              ))}
            </ul>
          ) : null}
          {p.public_reason ? <p style={{ margin: 0 }}>Public reason: {p.public_reason}</p> : null}
          {p.decision_note ? (
            <p className="muted" style={{ margin: 0 }}>
              Last note: {p.decision_note}
            </p>
          ) : null}
          {p.region_id ? (
            <p style={{ margin: 0 }}>
              Scored as <Link href={`/location/${p.region_id}`}>{p.region_id}</Link>.
            </p>
          ) : null}
        </div>
        <PointMap id={p.id} lat={p.lat} lon={p.lon} name={p.name} />
      </div>

      <details>
        <summary>
          What the point gives: {report.computed.length} criteria computed, {report.missing.length}{" "}
          need research
        </summary>
        <div className={styles.grid} style={{ marginTop: "0.75rem" }}>
          <div>
            <h3 style={{ marginTop: 0 }}>Computed now</h3>
            <dl className={styles.facts}>
              {report.computed.map((c) => (
                <div key={c.id} style={{ display: "contents" }}>
                  <dt>
                    {c.label}
                    {c.nearest_target ? (
                      <span className="muted">
                        {" "}
                        ({c.nearest_target.km.toLocaleString("en-US")} km from{" "}
                        {c.nearest_target.name})
                      </span>
                    ) : null}
                  </dt>
                  <dd>{c.score.toFixed(1)}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h3 style={{ marginTop: 0 }}>Needs research</h3>
            <p className="muted" style={{ marginTop: 0, fontSize: "0.9rem" }}>
              {report.missing.map((m) => m.label).join(", ")}.
            </p>
            {report.country_researched ? null : (
              <p className="muted" style={{ fontSize: "0.9rem" }}>
                {report.country_name} has no country research yet.
              </p>
            )}
          </div>
        </div>
      </details>

      {open.length ? (
        <div className={styles.grid}>
          {open.map((a) => (
            <RowForm key={a.decision} action={decideProposal} submit={a.submit} busy={a.busy} open>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="decision" value={a.decision} />
              {a.decision === "score" ? (
                <label className="field">
                  <span>{a.field}</span>
                  <input name="region_id" required pattern="[a-z]{2}(-[a-z0-9]+)+" />
                  <span className="hint">{a.hint}</span>
                </label>
              ) : (
                <label className="field">
                  <span>{a.field}</span>
                  <textarea
                    name="reason"
                    required
                    minLength={10}
                    maxLength={1000}
                    rows={2}
                    defaultValue={a.decision === "feature" ? p.public_reason : ""}
                  />
                  <span className="hint">{a.hint}</span>
                </label>
              )}
            </RowForm>
          ))}
        </div>
      ) : null}
    </article>
  );
}

export default async function Candidates() {
  await requireAdmin();
  const list = await allProposals();
  const waiting = list.filter((p) => p.status === "proposed").length;
  return (
    <>
      <header>
        <Crumbs trail={trails.admin("/members/admin/candidates")} />
        <h1>Proposed places</h1>
        <p className="lede">
          Places members proposed, on their <Link href="/members/places">Places</Link> page or
          through the MCP server. Featuring one shows it on the public{" "}
          <Link href="/location#considering">Location</Link> page with your reason, its point
          rounded to about 11 km and only what the point itself gives; never the proposer. It is
          scored only once its research is in data/ and pnpm data has run.
        </p>
      </header>
      <p className="muted" style={{ margin: 0 }}>
        {list.length} proposal{list.length === 1 ? "" : "s"}, {waiting} waiting for your decision.
      </p>
      {list.length ? (
        list.map((p) => <Candidate key={p.id} p={p} />)
      ) : (
        <p className="panel muted" style={{ margin: 0 }}>
          No one has proposed a place yet.
        </p>
      )}
    </>
  );
}
