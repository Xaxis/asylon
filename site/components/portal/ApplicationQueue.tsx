import Link from "next/link";
import { decideApplication } from "@/app/(portal)/members/stewards/applications/actions";
import { ActionForm } from "@/components/portal/ActionForm";
import {
  type AnswerId,
  AVAILABILITY,
  acceptance,
  applyFor,
  MEANS,
  mover,
  STATUS_LABEL,
} from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import {
  CRITERIA,
  CRITERION_IDS,
  CRITERION_SHORT,
  type Criterion,
  RELOCATE,
  stageOf,
} from "@/lib/stages";
import { type decided, MAILED, type Mailed, type QueueItem, saidFor } from "@/server/applications";
import { skills as skillCatalog, skillLabel } from "@/server/skills";
import { StatusTag, Thread } from "./Path";
import s from "./Path.module.css";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const waited = (since: Date) =>
  Math.max(0, Math.floor((Date.now() - since.getTime()) / 86_400_000));

/** An answer as the applicant chose it, in words. */
function said(id: AnswerId, value: unknown): string {
  const pick = (m: Record<string, string>) => m[String(value)] ?? String(value);
  switch (id) {
    case "charter_accept":
      return value === true ? "Accepts its rules as the basis for founding" : "Not accepted";
    case "availability":
      return pick(AVAILABILITY);
    case "means":
      return pick(MEANS);
    case "relocate_window":
      return pick(RELOCATE);
    case "hours_per_month":
      return `${String(value)} hours a month`;
    default:
      return String(value ?? "").trim() || "(left blank)";
  }
}

function CriterionSelect({ exclude = [] }: { exclude?: Criterion[] }) {
  return (
    <label className="field">
      <span>The written criterion it rests on</span>
      <select name="criterion" defaultValue="" required>
        <option value="" disabled>
          Choose one
        </option>
        {CRITERION_IDS.filter((c) => !exclude.includes(c)).map((c) => (
          <option key={c} value={c}>
            {CRITERIA[c]}
          </option>
        ))}
      </select>
    </label>
  );
}

function Item({ item, viewerId, back }: { item: QueueItem; viewerId: string; back: string }) {
  const { app, member, steps, events, history, earlier } = item;
  const questions = pathway().questions;
  const levels = skillCatalog().levels;
  const own = member.id === viewerId;
  const rated = app.answers?.skills ?? [];
  // Evidence by criterion: the steps that bear on it and the answers given for it.
  const by = CRITERION_IDS.map((c) => ({
    c,
    steps: steps.filter((q) => q.quest.criteria.includes(c)),
    answers: questions.filter((q) => q.criterion === c),
  })).filter((g) => g.steps.length || g.answers.length);
  const free = questions.filter((q) => q.criterion === null);
  // A request to reconsider: the decline it asks about, as it was decided.
  const first = app.reconsiders ? earlier.find((e) => e.id === app.reconsiders) : undefined;
  const asked = events.filter((e) => e.kind === "asked").at(-1);
  return (
    <article
      className={`panel ${s.item}`}
      aria-labelledby={`app-${app.id}`}
      data-application={app.id}
      data-member={member.email ?? member.id}
    >
      <div className={s.itemHead}>
        <h3 id={`app-${app.id}`}>{member.display_name || "No name yet"}</h3>
        <StatusTag status={app.status} />
      </div>
      <p className={s.meta}>
        {member.email ?? "orangecheck, no email"} ·{" "}
        {app.reconsiders ? "asked to reconsider" : "applied"} {day.format(app.created_at)} to{" "}
        {applyFor(app.stage)}, from {stageOf(app.from_stage).label.toLowerCase()} · waiting{" "}
        {waited(app.updated_at)} day
        {waited(app.updated_at) === 1 ? "" : "s"}
      </p>

      {first ? (
        <section className={s.reconsider} aria-label="The decision they ask you to reconsider">
          <h4>They ask the stewards to reconsider</h4>
          <p>
            Declined {first.decided_at ? day.format(first.decided_at) : ""}
            {first.decided_by ? ` by ${first.decided_by}` : ""}
            {first.criterion ? `, on ${CRITERIA[first.criterion]}` : ""}.
          </p>
          {first.decision_note ? <p>The reason given: {first.decision_note}</p> : null}
          <p className="muted">
            Their reasons for looking again are in the thread below. Decide it afresh on the same
            criteria; a second decline is final until the cooling period ends.
          </p>
        </section>
      ) : null}

      {app.answers ? (
        <div className={s.criteria}>
          {by.map((g) => (
            <section key={g.c} aria-label={CRITERIA[g.c]}>
              <h4>{CRITERION_SHORT[g.c]}</h4>
              <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
                {CRITERIA[g.c]}
              </p>
              {g.steps.length ? (
                <ul aria-label="Steps">
                  {g.steps.map((q) => (
                    <li key={q.quest.id} className={q.done ? s.met : s.unmet}>
                      {q.done ? "Done: " : "Not done: "}
                      {q.title}
                      {q.need > 1 ? ` (${q.have} of ${q.need})` : ""}
                    </li>
                  ))}
                </ul>
              ) : null}
              {g.c === "skills" ? (
                <p style={{ margin: 0, fontSize: "0.9rem" }}>
                  Rated:{" "}
                  {rated.length
                    ? rated
                        .map((k) => `${skillLabel(k.id)} (${levels[String(k.level)] ?? k.level})`)
                        .join(", ")
                    : "none"}
                </p>
              ) : null}
              {g.answers.length ? (
                <dl>
                  {g.answers.map((q) => (
                    <div key={q.id}>
                      <dt>{q.label}</dt>
                      <dd>{said(q.id, app.answers?.[q.id])}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </section>
          ))}
          {free.length ? (
            <section aria-label="Anything else">
              <h4>Anything else</h4>
              <dl>
                {free.map((q) => (
                  <div key={q.id}>
                    <dt>{q.label}</dt>
                    <dd>{said(q.id, app.answers?.[q.id])}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </div>
      ) : (
        <p className="form-error">
          These answers can&apos;t be shown: they no longer match the application form. Ask the
          founder, or ask the applicant to answer again.
        </p>
      )}

      <Thread events={events} reader="stewards" reconsidering={!!app.reconsiders} />

      <details className={s.history}>
        <summary>Their history</summary>
        <ul>
          <li>Joined {day.format(member.created_at)}.</li>
          {history.map((h) => (
            <li key={`${h.at.toISOString()}-${h.to_stage}`}>
              {h.from_stage ? `${stageOf(h.from_stage).label} to ` : ""}
              {stageOf(h.to_stage).label}, {day.format(h.at)}, by {mover(h.by_email)}
              {h.criterion
                ? `, on ${CRITERION_SHORT[h.criterion as Criterion] ?? h.criterion}`
                : ""}
              {h.note ? `: ${h.note}` : ""}
            </li>
          ))}
          {earlier.map((e) => (
            <li key={e.id}>
              An application to {applyFor(e.stage)}, {day.format(e.created_at)}:{" "}
              {STATUS_LABEL[e.status].toLowerCase()}
              {e.criterion ? `, on ${CRITERION_SHORT[e.criterion]}` : ""}.
            </li>
          ))}
        </ul>
      </details>

      {own ? (
        <p className="muted" style={{ margin: 0 }}>
          This is your own application. Another steward decides it.
        </p>
      ) : (
        <div className={s.decisions}>
          <details>
            <summary>Accept</summary>
            <ActionForm action={decideApplication} submit="Accept" busy="Accepting…">
              <input type="hidden" name="application_id" value={app.id} />
              <input type="hidden" name="move" value="approve" />
              <input type="hidden" name="back" value={back} />
              <CriterionSelect />
              <label className="field">
                <span>Your note, which they read</span>
                <textarea name="note" rows={3} maxLength={2000} minLength={3} required />
              </label>
              <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
                They are {acceptance(app.stage)}, and move to{" "}
                {stageOf(app.stage).label.toLowerCase()} with a ledger entry. A place in the
                founding group, not membership of the co-operative.
              </p>
            </ActionForm>
          </details>
          {app.status === "pending" ? (
            <details>
              <summary>Ask for more</summary>
              <ActionForm action={decideApplication} submit="Ask" busy="Sending…" quiet>
                <input type="hidden" name="application_id" value={app.id} />
                <input type="hidden" name="move" value="ask" />
                <input type="hidden" name="back" value={back} />
                <label className="field">
                  <span>Your question, which they read</span>
                  <textarea name="note" rows={3} maxLength={2000} minLength={10} required />
                </label>
              </ActionForm>
            </details>
          ) : (
            // One question at a time: a waiting application is asked again once they answer.
            <p className="muted" style={{ margin: 0 }}>
              {asked ? `Asked ${day.format(asked.at)}; ` : ""}waiting on their answer. You can still
              accept or decline.
            </p>
          )}
          <details>
            <summary>Decline</summary>
            <ActionForm action={decideApplication} submit="Decline" busy="Declining…" quiet>
              <input type="hidden" name="application_id" value={app.id} />
              <input type="hidden" name="move" value="decline" />
              <input type="hidden" name="back" value={back} />
              <CriterionSelect exclude={["request"]} />
              <label className="field">
                <span>The reason, which they read</span>
                <textarea name="note" rows={3} maxLength={2000} minLength={10} required />
              </label>
              <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
                {app.reconsiders
                  ? `This is final until the ${pathway().cooling_days}-day cooling period from the first decline ends; then they can apply again.`
                  : `They can ask you to reconsider, once, or apply again after the ${pathway().cooling_days}-day cooling period.`}
              </p>
            </ActionForm>
          </details>
        </div>
      )}
    </article>
  );
}

/**
 * What a decision may rest on, and what it never may, at the head of the queue: the written criteria
 * only (law-fair-housing in data/decisions/legal.json), in the words the applicant reads.
 */
function Rules() {
  const p = pathway();
  const plain = (t: string) => t.replace(/\s*\[@[^\]]+\]/g, "");
  return (
    <section className={`panel ${s.rules}`} aria-labelledby="rules">
      <h2 id="rules">What a decision rests on</h2>
      <ul>
        {CRITERION_IDS.filter((c) => c !== "request").map((c) => (
          <li key={c}>
            <strong>{CRITERION_SHORT[c]}:</strong> {CRITERIA[c]}.
          </li>
        ))}
      </ul>
      <p>{plain(p.never.text)}</p>
      <p className="muted">
        {plain(p.who_decides.text)} The sources are in{" "}
        <Link href="/join#how">How joining works</Link>.
      </p>
    </section>
  );
}

/**
 * The approval queue: open applications oldest first, each with the applicant's steps and answers
 * by written criterion, what has passed between them and the stewards, their history, and the
 * three decisions. Then the latest decisions, for the record.
 */
export async function ApplicationQueue({
  items,
  recent,
  viewerId,
  back,
  query,
}: {
  items: QueueItem[];
  recent: Awaited<ReturnType<typeof decided>>;
  viewerId: string;
  back: string;
  query: Record<string, string | string[] | undefined>;
}) {
  const mail = MAILED.find((m) => m === query.mail) as Mailed | undefined;
  const just =
    typeof query.decided === "string" && mail ? await saidFor(query.decided, mail) : null;
  const pending = items.filter((i) => i.app.status === "pending");
  const waiting = items.filter((i) => i.app.status === "more_info");
  return (
    <>
      {just ? (
        <p role="status" className="form-ok" style={{ margin: 0 }}>
          {just}
        </p>
      ) : null}

      <Rules />

      <section className={s.queue} aria-labelledby="pending">
        <h2 id="pending">Waiting for a decision ({pending.length})</h2>
        {pending.length ? (
          pending.map((i) => <Item key={i.app.id} item={i} viewerId={viewerId} back={back} />)
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            Nothing is waiting. Applications appear here, oldest first, as people send them.
          </p>
        )}
      </section>

      {waiting.length ? (
        <section className={s.queue} aria-labelledby="waiting">
          <h2 id="waiting">Waiting on the applicant ({waiting.length})</h2>
          {waiting.map((i) => (
            <Item key={i.app.id} item={i} viewerId={viewerId} back={back} />
          ))}
        </section>
      ) : null}

      <section className="panel stack" aria-labelledby="decided">
        <h2 id="decided">Decided lately</h2>
        {recent.length ? (
          <ul className={s.thread}>
            {recent.map((r) => (
              <li key={r.id} data-role="steward" data-decided={r.id}>
                <p className={s.when}>
                  {day.format(r.decided_at ?? r.updated_at)}: {r.display_name || "No name yet"}, to{" "}
                  {applyFor(r.stage)} <StatusTag status={r.status} />
                  {r.decided_by ? ` by ${r.decided_by}` : ""}
                </p>
                {r.criterion ? <p>On {CRITERIA[r.criterion]}.</p> : null}
                {r.decision_note ? <p>{r.decision_note}</p> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            No decisions yet.
          </p>
        )}
      </section>
    </>
  );
}
