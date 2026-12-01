import { CitedText } from "@/components/Cites";
import { questTitle } from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import { CRITERION_SHORT, stageOf } from "@/lib/stages";
import s from "./HowJoining.module.css";

/** What happens when a stage's steps are done, by how the stage moves on. */
export const ADVANCE_TEXT = {
  automatic: "When these are done, the portal moves you on by itself.",
  application: "When these are done, you can apply.",
  stewards: "The stewards move you on.",
} as const;

/** The sources the section cites, for the page's source list. */
export function howJoiningSources(): string[] {
  const p = pathway();
  return [
    ...p.fairness.sources,
    ...p.who_decides.sources,
    ...p.never.sources,
    ...p.accommodation.sources,
  ];
}

/**
 * "How joining works" on /join: every stage's published steps, read from data/pathway.json, so the
 * bar a person meets in the portal is the one anyone can read here. No link leads into the portal.
 */
export function HowJoining() {
  const p = pathway();
  return (
    <section className="section" aria-labelledby="how">
      <div className="wrap stack" style={{ "--stack": "1.5rem" } as React.CSSProperties}>
        <div className="prose">
          <h2 id="how">How joining works</h2>
          <p>{p.note}</p>
        </div>
        <ol className={s.stages}>
          {p.stages.map((step) => (
            <li key={step.stage} className={s.stage}>
              <h3>
                {stageOf(step.stage).label} to {stageOf(step.next).label.toLowerCase()}
              </h3>
              <p className="muted">{step.summary}</p>
              {step.quests.length ? (
                <ul className={s.quests}>
                  {step.quests.map((q) => (
                    <li key={q.id}>
                      <p className={s.title}>{questTitle(q)}</p>
                      <p>{q.why}</p>
                      <p className="muted">{q.how}</p>
                      <p className={s.bears}>
                        Bears on: {q.criteria.map((c) => CRITERION_SHORT[c]).join(", ")}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className={s.advance}>{ADVANCE_TEXT[step.advance]}</p>
            </li>
          ))}
        </ol>
        <div className="grid grid-2">
          <div className="limit">
            <h3>What an application asks</h3>
            <ul className={s.questions}>
              {p.questions.map((q) => (
                <li key={q.id}>
                  {q.label}
                  {q.criterion ? (
                    <span className="muted"> ({CRITERION_SHORT[q.criterion]})</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
          <div className="limit">
            <h3>How the stewards answer</h3>
            <p>
              Each application is accepted, answered with a question, or declined, and every
              decision names the criterion it rests on, with a note you can read. After a decline
              you can apply for the same stage again once {p.cooling_days} days have passed.{" "}
              {p.cooling_why}
            </p>
            <p>
              <CitedText text={p.fairness.text} />
            </p>
            <p>
              <CitedText text={p.who_decides.text} />
            </p>
            <p>
              <CitedText text={p.never.text} />
            </p>
            <p>
              <CitedText text={p.accommodation.text} />
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
