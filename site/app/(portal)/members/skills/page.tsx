import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/portal/ActionForm";
import { PathNext } from "@/components/portal/Path";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { skills } from "@/server/skills";
import { saveSkills } from "./actions";

export const metadata: Metadata = { title: "Skills" };
export const dynamic = "force-dynamic";

export default async function Skills() {
  const viewer = await requireViewer();
  const mine = await pg()<{ skill_id: string; level: number }[]>`
    select skill_id, level from asylon.member_skills where member_id = ${viewer.memberId}`;
  const level = new Map(mine.map((m) => [m.skill_id, m.level]));
  const { groups, levels, note } = skills();
  return (
    <>
      <header>
        <p className="label">Skills</p>
        <h1>What you can do</h1>
        <p className="lede">
          Be honest rather than modest or generous. The village plans around real gaps, and learning
          a skill now is one of the best things anyone can do in Phase 0.
        </p>
        <p className="muted">
          How many members the village needs in each, and which to learn first:{" "}
          <Link href="/roadmap/skills">the skills matrix</Link>.
        </p>
      </header>
      <ActionForm action={saveSkills} submit="Save skills" sticky>
        <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
          {note.split(". How many")[0]}.
        </p>
        {groups.map((g) => (
          <fieldset key={g.id} className="panel skill-group">
            <legend>{g.label}</legend>
            {g.skills.map((s) => (
              <div key={s.id} className="skill-row">
                <div>
                  <p className="skill-name" id={`l-${s.id}`}>
                    {s.label}
                  </p>
                  <p className="muted skill-why">{s.why}</p>
                </div>
                <select
                  key={String(level.get(s.id) ?? "")}
                  name={`skill:${s.id}`}
                  defaultValue={String(level.get(s.id) ?? "")}
                  aria-labelledby={`l-${s.id}`}
                >
                  <option value="">None</option>
                  {Object.entries(levels).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </fieldset>
        ))}
      </ActionForm>
      <PathNext here="/members/skills" />
    </>
  );
}
