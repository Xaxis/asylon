import type { Metadata } from "next";
import Link from "next/link";
import { stageOf } from "@/lib/stages";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { getMember } from "@/server/members";
import { open } from "@/server/messages";
import { skillLabel } from "@/server/skills";

export const metadata: Metadata = { title: "Directory" };
export const dynamic = "force-dynamic";

export default async function Directory() {
  const viewer = await requireViewer();
  const [me, messages] = await Promise.all([getMember(viewer.memberId), open()]);
  const allowed = me.stage !== "interested" || viewer.steward;
  const people = allowed
    ? await pg()<
        {
          id: string;
          display_name: string;
          home_region: string;
          country: string;
          stage: string;
          about: string;
          skills: string[];
        }[]
      >`
        select m.id, m.display_name, m.home_region, m.country, m.stage, m.about,
               array(select s.skill_id from asylon.member_skills s where s.member_id = m.id order by s.level desc, s.skill_id) as skills
          from asylon.members m
         where m.directory_opt_in and m.display_name <> '' and m.stage <> 'interested'
         order by m.stage_changed_at`
    : [];
  return (
    <>
      <header>
        <p className="label">Directory</p>
        <h1>Who is here</h1>
        <p className="lede">
          Correspondents and members who chose to be listed. Emails are never shown; to reach
          someone,{" "}
          {messages ? (
            <>
              ask the stewards in <Link href="/members/messages">Messages</Link>
            </>
          ) : (
            "reply to any email from us"
          )}{" "}
          and they will introduce you.
        </p>
        {allowed ? (
          <p className="muted" style={{ marginTop: "0.75rem" }} data-listed={me.directory_opt_in}>
            {me.directory_opt_in && me.display_name
              ? "You are listed here. "
              : me.directory_opt_in
                ? "You chose to be listed, but appear once your profile has a name. "
                : "You are not listed. "}
            <Link href="/members/profile#privacy">Change it in your profile</Link>.
          </p>
        ) : null}
      </header>
      {!allowed ? (
        <p className="panel" style={{ margin: 0 }}>
          The directory opens once you are a correspondent: complete your{" "}
          <Link href="/members/profile">profile</Link> and sign the{" "}
          <Link href="/members/agreements/letter-of-intent">letter of intent</Link>.
        </p>
      ) : people.length ? (
        <div className="people">
          {people.map((p) => (
            <article key={p.id} className="panel person">
              <h2>{p.display_name}</h2>
              <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
                {[p.home_region, p.country].filter(Boolean).join(", ")} · {stageOf(p.stage).label}
              </p>
              {p.about ? (
                <p style={{ margin: "0.75rem 0 0" }}>
                  {p.about.length > 280 ? `${p.about.slice(0, 277)}…` : p.about}
                </p>
              ) : null}
              {p.skills.length ? (
                <ul className="chips">
                  {p.skills.slice(0, 8).map((s) => (
                    <li key={s}>{skillLabel(s)}</li>
                  ))}
                </ul>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <p className="muted">
          No one has chosen to be listed yet. You can, in your{" "}
          <Link href="/members/profile#privacy">profile</Link>.
        </p>
      )}
    </>
  );
}
