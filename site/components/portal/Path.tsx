import Link from "next/link";
import {
  applyFor,
  asStage,
  isOpen,
  nextQuest,
  type QuestState,
  questHref,
  STATUS_LABEL,
  stageQuests,
  stepOf,
} from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import { STAGES, stageOf } from "@/lib/stages";
import { type ApplicationEvent, type Standing, standing } from "@/server/applications";
import { requireViewer } from "@/server/auth/viewer";
import s from "./Path.module.css";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

/** An application's status, as a small label. */
export function StatusTag({ status }: { status: keyof typeof STATUS_LABEL }) {
  return (
    <span className={s.status} data-status={status}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/**
 * The one thing to do next, at the top of the member home: answer the stewards, apply, the next
 * step not yet done, or, when nothing waits on the member, what happens now. `notices` says the
 * stewards' notices are on the page (`#notices`), where call times are posted; `messages` that the
 * member can write to the stewards in the portal.
 */
export function NextStep({
  standing,
  notices = false,
  messages = false,
}: {
  standing: Standing;
  notices?: boolean;
  messages?: boolean;
}) {
  const { member, steps, check, applications, reconsider } = standing;
  const open = applications.find((a) => isOpen(a.status));
  const first = nextQuest(steps);
  const done = steps.filter((q) => q.done).length;
  let title: string;
  let text: string;
  let action: { href: string; label: string } | null = null;

  if (open?.status === "more_info") {
    const asked = open.events.filter((e) => e.kind === "asked").at(-1);
    title = "The stewards asked you something";
    text = asked?.message ?? "They would like to know a little more before they decide.";
    action = { href: "/members/apply", label: "Answer them" };
  } else if (open) {
    title = open.reconsiders
      ? "Your request to reconsider is with the stewards"
      : `Your application to ${applyFor(open.stage)} is with the stewards`;
    text = `You sent it on ${day.format(open.created_at)}. They answer here and by email, and every decision names the written criterion it rests on.`;
    action = { href: "/members/apply", label: "See your application" };
  } else if (check.ok) {
    title = `You can apply to ${applyFor(check.to)}`;
    text =
      "Every step for your stage is done. The application is short: the charter's rules, taking part, the work, the share, and when you could move.";
    action = { href: "/members/apply", label: `Apply to ${applyFor(check.to)}` };
  } else if (check.why === "cooling") {
    title = `You can apply again from ${day.format(check.until)}`;
    text = reconsider
      ? `Your last application was declined, with the criterion it rested on and a reason. If you think it misreads the criterion, you can ask the stewards to reconsider, once, until ${day.format(reconsider.until)}. Your steps and records stay as they are meanwhile.`
      : "Your last application was declined, with the criterion it rested on and a reason. Your steps and records stay as they are meanwhile.";
    action = { href: "/members/apply", label: "Read the decision" };
  } else if (first) {
    const q = first.step;
    title = q.title;
    text = `${q.quest.why} ${q.quest.how}`;
    const href = questHref(q.quest.evidence);
    action = href ? { href, label: "Do this now" } : null;
    if (first.stewards) {
      text = `Everything else for this stage is done; this step is one the stewards record. ${text}`;
      if (messages) action = { href: "/members/messages", label: "Write to the stewards" };
      else if (notices) action = { href: "#notices", label: "See the stewards' notices" };
    }
  } else {
    const step = stepOf(pathway(), member.stage);
    title = member.stage === "alumni" ? "Always welcome back" : `You are ${asStage(member.stage)}`;
    text = step?.summary ?? stageOf(member.stage).short;
  }

  return (
    <section className={`panel ${s.next}`} aria-labelledby="next-step">
      <p className="label" style={{ margin: 0 }}>
        Next step
        {steps.length && !open && !check.ok ? (
          <span className="muted">
            {" "}
            · {done} of {steps.length} done for this stage
          </span>
        ) : null}
      </p>
      <h2 id="next-step">{title}</h2>
      <p>{text}</p>
      {action ? (
        <p className={s.nextActions}>
          <Link className="btn" href={action.href}>
            {action.label}
          </Link>
        </p>
      ) : null}
    </section>
  );
}

/**
 * Where to go from a step's own page (`here`, the page a step names, as `questHref` gives it): the
 * application once every step is done, or else the first step not done that lives on another
 * page. A member who has just saved a profile or signed a letter is pointed on, not left to find
 * the overview. Nothing while this page's own step is still to do, while an application is with
 * the stewards, or when nothing on the path is next.
 */
export async function PathNext({ here }: { here: string }) {
  const viewer = await requireViewer();
  const { steps, check, applications } = await standing(viewer.memberId);
  if (applications.some((a) => isOpen(a.status))) return null;
  const own = steps.find((q) => questHref(q.quest.evidence) === here);
  if (own && !own.done) return null;
  const later = steps.find((q) => {
    const href = questHref(q.quest.evidence);
    return !q.done && href !== null && href !== here;
  });
  const next = check.ok
    ? { href: "/members/apply", title: `Apply to ${applyFor(check.to)}` }
    : later
      ? { href: questHref(later.quest.evidence) as string, title: later.title }
      : null;
  if (!next) return null;
  const done = steps.filter((q) => q.done).length;
  return (
    <aside className={`panel ${s.next} ${s.after}`} aria-labelledby="path-next">
      <p className="label" style={{ margin: 0 }}>
        {own ? "Done here. " : ""}Next on your path
        {steps.length ? (
          <span className="muted">
            {" "}
            · {done} of {steps.length} done for this stage
          </span>
        ) : null}
      </p>
      <p id="path-next" className={s.afterTitle}>
        <Link href={next.href}>{next.title}</Link>
      </p>
    </aside>
  );
}

const WHEN = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

/**
 * What happened to an application, in order. The applicant reads "the stewards", never which
 * steward; the stewards read who acted.
 */
export function Thread({
  events,
  reader,
  reconsidering = false,
}: {
  events: ApplicationEvent[];
  reader: "applicant" | "stewards";
  /** The application asks the stewards to look again at a decline. */
  reconsidering?: boolean;
}) {
  const who = (e: ApplicationEvent) =>
    e.role === "applicant"
      ? reader === "applicant"
        ? "You"
        : "The applicant"
      : reader === "applicant"
        ? "The stewards"
        : e.actor;
  const what: Record<ApplicationEvent["kind"], string> = {
    submitted: reconsidering ? "asked the stewards to reconsider" : "sent the application",
    asked: "asked",
    answered: "answered",
    approved: "accepted it",
    declined: "declined it",
    withdrawn: "withdrew it",
  };
  return (
    <ol className={s.thread} aria-label="What has happened">
      {events.map((e) => (
        <li key={e.id} data-role={e.role} data-kind={e.kind}>
          <p className={s.when}>
            {who(e)} {what[e.kind]}, {WHEN.format(e.at)} UTC
          </p>
          {e.message ? <p>{e.message}</p> : null}
        </li>
      ))}
    </ol>
  );
}

/** A stage's steps as a checklist: what is done, and for what is not, how. */
export function QuestList({ steps, id }: { steps: QuestState[]; id?: string }) {
  return (
    <ul className={s.quests} id={id}>
      {steps.map((q) => {
        const href = questHref(q.quest.evidence);
        const counted = q.need > 1;
        return (
          <li key={q.quest.id} data-done={q.done ? "" : undefined} data-quest={q.quest.id}>
            <span className={s.check} aria-hidden="true">
              {q.done ? "✓" : ""}
            </span>
            <div>
              <p className={s.questTitle}>
                {href && !q.done ? <Link href={href}>{q.title}</Link> : q.title}
                <span className="sr-only">{q.done ? " (done)" : " (not done yet)"}</span>
                {counted && !q.done ? (
                  <span className={s.tally}>
                    {q.have} of {q.need}
                  </span>
                ) : null}
              </p>
              {q.done ? null : (
                <>
                  <p className="muted small">{q.quest.why}</p>
                  <p className={s.how}>{q.quest.how}</p>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The journey: every stage of the path with where the member is, this stage's steps as a
 * checklist with how many are done, the application where it stands between this stage and the
 * next, and what the next stage will ask. Nothing here compares anyone with anyone.
 */
export function Journey({
  standing,
  reached,
}: {
  standing: Standing;
  /** When the member reached each stage, from their history. */
  reached: Record<string, Date>;
}) {
  const p = pathway();
  const { member, steps, check, applications, evidence } = standing;
  const path = STAGES.filter((st) => st.id !== "alumni");
  const index = path.findIndex((st) => st.id === member.stage);
  const open = applications.find((a) => isOpen(a.status));
  const done = steps.filter((q) => q.done).length;

  return (
    <section className="panel" aria-labelledby="path">
      <h2 id="path">Your path</h2>
      <p className="muted" style={{ margin: 0 }}>
        Everyone takes the same published steps, and every decision names the written criterion it
        rests on. <Link href="/join#how">How joining works</Link>
      </p>
      <ol className={s.journey} aria-label="Stages">
        {path.map((st, i) => {
          const state =
            index < 0
              ? "later"
              : i < index
                ? "past"
                : i === index
                  ? "now"
                  : i === index + 1
                    ? "next"
                    : "later";
          const step = stepOf(p, st.id);
          const ahead = state === "next" ? stageQuests(p, st.id, evidence) : [];
          return (
            <li
              key={st.id}
              data-state={state}
              data-stage={st.id}
              aria-current={state === "now" ? "step" : undefined}
            >
              <span className={s.node} aria-hidden="true">
                {state === "past" ? "✓" : i + 1}
              </span>
              <div className={s.stageBody}>
                <h3>
                  {st.label}
                  {state === "now" ? <span className={s.here}>You are here</span> : null}
                  {state === "past" ? <span className="sr-only">(reached)</span> : null}
                </h3>
                {state === "past" ? (
                  <p className="muted small">
                    {reached[st.id] ? `Reached ${day.format(reached[st.id] as Date)}` : "Reached"}
                  </p>
                ) : null}
                {state === "now" ? (
                  <>
                    <p>{step?.summary ?? st.short}</p>
                    {steps.length ? (
                      <>
                        <p className={s.count}>
                          <span>
                            {done} of {steps.length} steps done
                          </span>
                          <progress
                            className={s.progress}
                            value={done}
                            max={steps.length}
                            aria-label={`${done} of ${steps.length} steps done for ${st.label.toLowerCase()}`}
                          />
                        </p>
                        <QuestList steps={steps} id="steps" />
                      </>
                    ) : null}
                  </>
                ) : null}
                {state === "next" ? (
                  <>
                    <p className="muted small">{st.short}</p>
                    {open ? (
                      <div className={s.applied} data-application={open.status}>
                        <StatusTag status={open.status} />
                        <p>
                          You applied on {day.format(open.created_at)}.{" "}
                          <Link href="/members/apply">Your application</Link>
                        </p>
                      </div>
                    ) : check.ok ? (
                      <div className={s.applied}>
                        <p>Ready when you are.</p>
                        <Link className="btn small" href="/members/apply">
                          Apply to {applyFor(check.to)}
                        </Link>
                      </div>
                    ) : null}
                    {ahead.length ? (
                      <details className={s.ahead}>
                        <summary>What {st.label.toLowerCase()}s are asked to do next</summary>
                        <ul>
                          {ahead.map((q) => (
                            <li key={q.quest.id}>{q.title}</li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </>
                ) : null}
                {state === "later" ? <p className="muted small">{st.short}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
