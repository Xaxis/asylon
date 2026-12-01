import Link from "next/link";
import { type AnswerId, AVAILABILITY, MEANS, type Question } from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import { CAPITAL, CRITERIA, CRITERION_SHORT, type Criterion, RELOCATE } from "@/lib/stages";
import { skills as skillCatalog, skillLabel } from "@/server/skills";
import s from "./Path.module.css";

/** What the fields start with: the profile's for a new application, the last answers otherwise. */
export interface AnswerDefaults {
  charter_accept: boolean;
  charter_questions: string;
  hours_per_month: number;
  availability: string;
  taking_part: string;
  skills_note: string;
  means: string;
  capital_band: string;
  relocate_window: string;
  anything_else: string;
}

function Hint({ q }: { q: Question }) {
  return (
    <span className="hint" id={`hint-${q.id}`}>
      {q.hint}
    </span>
  );
}

function Choices({
  q,
  options,
  value,
}: {
  q: Question;
  options: Record<string, string>;
  value: string;
}) {
  return (
    <fieldset className={s.choices} aria-describedby={`hint-${q.id}`}>
      <legend>{q.label}</legend>
      {Object.entries(options).map(([k, label]) => (
        <label key={k} className="check">
          <input type="radio" name={q.id} value={k} defaultChecked={value === k} required />
          <span>{label}</span>
        </label>
      ))}
      <Hint q={q} />
    </fieldset>
  );
}

function Pick({
  q,
  options,
  value,
}: {
  q: Question;
  options: Record<string, string>;
  value: string;
}) {
  return (
    <label className="field">
      <span>{q.label}</span>
      <select name={q.id} defaultValue={value} aria-describedby={`hint-${q.id}`}>
        {Object.entries(options).map(([k, label]) => (
          <option key={k} value={k}>
            {label}
          </option>
        ))}
      </select>
      <Hint q={q} />
    </label>
  );
}

function Text({
  q,
  value,
  min = 0,
  rows = 4,
}: {
  q: Question;
  value: string;
  min?: number;
  rows?: number;
}) {
  return (
    <label className="field">
      <span>{q.label}</span>
      <textarea
        name={q.id}
        defaultValue={value}
        rows={rows}
        maxLength={2000}
        minLength={min || undefined}
        required={min > 0}
        aria-describedby={`hint-${q.id}`}
      />
      <Hint q={q} />
    </label>
  );
}

/**
 * The application's questions, one fieldset a written criterion, worded by data/pathway.json. The
 * applicant's rated skills are shown with the skills question and go with the application.
 */
export function AnswerFields({
  defaults,
  skills,
}: {
  defaults: AnswerDefaults;
  skills: { id: string; level: number }[];
}) {
  const questions = pathway().questions;
  const levels = skillCatalog().levels;
  const field = (q: Question) => {
    const v = defaults[q.id as AnswerId];
    switch (q.id as AnswerId) {
      case "charter_accept":
        return (
          <div key={q.id} className="stack" style={{ "--stack": "0.4rem" } as React.CSSProperties}>
            <label className="check">
              <input
                type="checkbox"
                name={q.id}
                defaultChecked={defaults.charter_accept}
                required
                aria-describedby={`hint-${q.id}`}
              />
              <span>{q.label}</span>
            </label>
            <p className="hint" id={`hint-${q.id}`} style={{ margin: 0 }}>
              {q.hint} <Link href="/charter">Read the charter</Link>
            </p>
          </div>
        );
      case "hours_per_month":
        return (
          <label key={q.id} className="field">
            <span>{q.label}</span>
            <input
              type="number"
              name={q.id}
              min={0}
              max={400}
              step={1}
              inputMode="numeric"
              defaultValue={String(v)}
              aria-describedby={`hint-${q.id}`}
            />
            <Hint q={q} />
          </label>
        );
      case "availability":
        return <Choices key={q.id} q={q} options={AVAILABILITY} value={String(v)} />;
      case "means":
        return <Choices key={q.id} q={q} options={MEANS} value={String(v)} />;
      case "capital_band":
        return <Pick key={q.id} q={q} options={CAPITAL} value={String(v)} />;
      case "relocate_window":
        return <Pick key={q.id} q={q} options={RELOCATE} value={String(v)} />;
      case "taking_part":
        return <Text key={q.id} q={q} value={String(v)} min={40} />;
      case "skills_note":
        return (
          <div key={q.id} className="stack" style={{ "--stack": "0.75rem" } as React.CSSProperties}>
            {skills.length ? (
              <ul className={s.skillList} aria-label="Your rated skills">
                {skills.map((k) => (
                  <li key={k.id}>
                    {skillLabel(k.id)}: {levels[String(k.level)] ?? k.level}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted" style={{ margin: 0 }}>
                No skills rated yet.
              </p>
            )}
            <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
              <Link href="/members/skills">Change them on your Skills page</Link>
            </p>
            <Text q={q} value={String(v)} min={20} />
          </div>
        );
      default:
        return <Text key={q.id} q={q} value={String(v)} rows={3} />;
    }
  };
  // One fieldset a criterion, in the order the questions first name them.
  const groups: { criterion: Criterion | null; questions: Question[] }[] = [];
  for (const q of questions) {
    const g = groups.find((x) => x.criterion === q.criterion);
    if (g) g.questions.push(q);
    else groups.push({ criterion: q.criterion, questions: [q] });
  }
  return (
    <>
      {groups.map((g) => (
        <fieldset key={g.criterion ?? "other"} className={`panel ${s.section}`}>
          <legend>{g.criterion ? CRITERION_SHORT[g.criterion] : "Anything else"}</legend>
          {g.criterion ? <p className={s.criterion}>Criterion: {CRITERIA[g.criterion]}</p> : null}
          {g.questions.map(field)}
        </fieldset>
      ))}
    </>
  );
}
