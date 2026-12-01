import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/portal/ActionForm";
import { type AnswerDefaults, AnswerFields } from "@/components/portal/AnswerFields";
import { QuestList, StatusTag, Thread } from "@/components/portal/Path";
import { acceptance, applyFor, coolingEnds, isOpen, stepOf } from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import { CRITERIA, stageOf } from "@/lib/stages";
import { standing } from "@/server/applications";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { apply, reconsiderIt, reply, withdrawIt } from "./actions";

export const metadata: Metadata = { title: "Application" };
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

const SAID = {
  sent: "Sent. Your application is with the stewards. They answer here and by email.",
  answered: "Sent. Your answer is with the stewards.",
  withdrawn: "Withdrawn. You can apply again whenever you are ready.",
  reconsider: "Sent. The stewards will look at their decision again, and answer here and by email.",
} as const;

export default async function ApplyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await requireViewer();
  const [st, q] = await Promise.all([standing(viewer.memberId), searchParams]);
  const { member, check, steps, applications, reconsider } = st;
  const said = (Object.keys(SAID) as (keyof typeof SAID)[]).find((k) => q[k] === "1");
  const open = applications.find((a) => isOpen(a.status));
  const past = applications.filter((a) => !isOpen(a.status));
  const skills = [
    ...(await pg()<{ id: string; level: number }[]>`
      select skill_id as id, level from asylon.member_skills where member_id = ${member.id}
       order by skill_id`),
  ];
  const fromProfile: AnswerDefaults = {
    charter_accept: false,
    charter_questions: "",
    hours_per_month: member.hours_per_month,
    availability: "",
    taking_part: "",
    skills_note: "",
    means: "",
    relocate_window: member.relocate_window,
    anything_else: "",
  };
  const to = open ? open.stage : "to" in check ? check.to : null;
  const step = stepOf(pathway(), member.stage);
  const asked = open?.events.filter((e) => e.kind === "asked").at(-1);

  return (
    <>
      <header>
        <p className="label">Application</p>
        <h1>{to ? `Apply to ${applyFor(to)}` : "Applications"}</h1>
        <p className="lede">
          The questions follow the written criteria, the same for everyone. Only you, the stewards
          and the admin read your answers.
        </p>
        <p className="muted">
          Being accepted gives you a place in the founding group, not membership of the
          co-operative, which the board its members elect decides once it is formed.{" "}
          <Link href="/join#how">How joining works</Link> says who decides, and what never counts.
        </p>
      </header>

      {said ? (
        <p role="status" className="form-ok" style={{ margin: 0 }}>
          {SAID[said]}
        </p>
      ) : null}

      {open ? (
        <section className="panel stack" aria-labelledby="open">
          <h2 id="open">
            {open.reconsiders ? "Your request to reconsider: " : "Your application to "}
            {applyFor(open.stage)} <StatusTag status={open.status} />
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            Sent {day.format(open.created_at)}, from {stageOf(open.from_stage).label.toLowerCase()}.
            {open.status === "pending"
              ? " The stewards answer by accepting it, asking you something, or declining it with the criterion it rests on and a reason."
              : " The stewards asked you something. Answer below, and change any of your answers if you like."}
          </p>
          <Thread events={open.events} reader="applicant" reconsidering={!!open.reconsiders} />
        </section>
      ) : null}

      {open?.status === "more_info" && open.answers ? (
        <ActionForm action={reply} submit="Send my answer" busy="Sending…" className="stack">
          <section className="panel stack" aria-labelledby="answer">
            <h2 id="answer">Your answer</h2>
            {asked ? (
              <p className="muted" style={{ margin: 0, whiteSpace: "pre-line" }}>
                {asked.message}
              </p>
            ) : null}
            <input type="hidden" name="application_id" value={open.id} />
            <label className="field">
              <span>Your answer to the stewards</span>
              <textarea name="reply" rows={5} maxLength={4000} minLength={3} required />
            </label>
          </section>
          <details className="panel">
            <summary className="linkish">Change your answers too</summary>
            <div className="stack" style={{ marginTop: "1rem" }}>
              <AnswerFields defaults={open.answers} skills={skills} />
            </div>
          </details>
        </ActionForm>
      ) : null}

      {open ? (
        <ActionForm
          action={withdrawIt}
          submit="Withdraw"
          busy="Withdrawing…"
          quiet
          className="panel stack"
        >
          <h2>Withdraw</h2>
          <p style={{ margin: 0 }}>
            Taking it back closes it with no decision. You can apply again whenever you are ready.
          </p>
          <input type="hidden" name="application_id" value={open.id} />
          <label className="check">
            <input type="checkbox" name="confirm" required />
            <span>Withdraw my application</span>
          </label>
        </ActionForm>
      ) : check.ok ? (
        <ActionForm
          action={apply}
          submit={`Apply to ${applyFor(check.to)}`}
          busy="Sending…"
          className="stack"
        >
          <p style={{ margin: 0 }}>
            Every step for your stage is done. Answer plainly: there are no right answers, only
            honest ones, and the stewards may ask you about any of them.
          </p>
          <AnswerFields defaults={fromProfile} skills={skills} />
        </ActionForm>
      ) : check.why === "steps" ? (
        <section className="panel stack" aria-labelledby="first">
          <h2 id="first">First, the steps for your stage</h2>
          <p style={{ margin: 0 }}>
            The form to {applyFor(check.to)} opens here when every step below is done.
          </p>
          <QuestList steps={steps} />
        </section>
      ) : check.why === "cooling" ? (
        <section className="panel stack" aria-labelledby="again">
          <h2 id="again">You can apply again from {day.format(check.until)}</h2>
          <p style={{ margin: 0 }}>
            After a decline, the same stage waits {pathway().cooling_days} days.{" "}
            {pathway().cooling_why}
          </p>
        </section>
      ) : check.why === "none" ? (
        <section className="panel stack" aria-labelledby="none">
          <h2 id="none">Nothing to apply for from here</h2>
          <p style={{ margin: 0 }}>{step?.summary ?? stageOf(member.stage).short}</p>
          <p style={{ margin: 0 }}>
            <Link href="/members">Back to your path</Link>
          </p>
        </section>
      ) : null}

      {!open && reconsider ? (
        <ActionForm
          action={reconsiderIt}
          submit="Ask them to reconsider"
          busy="Sending…"
          className="panel stack"
        >
          <h2 id="reconsider">Ask the stewards to reconsider</h2>
          <p style={{ margin: 0 }}>
            If you think the decision misreads the criterion it names, or something it rests on has
            changed, say why and the stewards look at it again, with your reasons beside their
            decision. You can ask once, until {day.format(reconsider.until)}.
          </p>
          <input type="hidden" name="application_id" value={reconsider.id} />
          <label className="field">
            <span>Why it should be looked at again</span>
            <textarea name="why" rows={5} maxLength={2000} minLength={20} required />
          </label>
        </ActionForm>
      ) : null}

      {past.length ? (
        <section className="panel stack" aria-labelledby="earlier">
          <h2 id="earlier">Earlier applications</h2>
          {past.map((a) => (
            <article
              key={a.id}
              className="stack"
              style={{ "--stack": "0.5rem" } as React.CSSProperties}
              data-past={a.status}
            >
              <h3 style={{ fontSize: "1.05rem", margin: 0 }}>
                {a.reconsiders ? "Reconsidering, to " : "To "}
                {applyFor(a.stage)} <StatusTag status={a.status} />
              </h3>
              <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
                Sent {day.format(a.created_at)}
                {a.decided_at
                  ? `, decided ${day.format(a.decided_at)}`
                  : `, closed ${day.format(a.updated_at)}`}
                {a.status === "declined" && a.decided_at
                  ? `. You could apply again from ${day.format(coolingEnds(pathway(), past.find((f) => f.id === a.reconsiders)?.decided_at ?? a.decided_at))}.`
                  : "."}
              </p>
              {a.status === "approved" ? (
                <p style={{ margin: 0 }}>You were {acceptance(a.stage)}.</p>
              ) : null}
              {a.criterion ? (
                <p style={{ margin: 0 }}>The criterion it rests on: {CRITERIA[a.criterion]}.</p>
              ) : null}
              {a.decision_note ? (
                <p style={{ margin: 0, whiteSpace: "pre-line" }}>
                  {a.status === "declined" ? "The reason: " : "The stewards' note: "}
                  {a.decision_note}
                </p>
              ) : null}
            </article>
          ))}
        </section>
      ) : null}
    </>
  );
}
