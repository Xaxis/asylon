import type { Metadata } from "next";
import Link from "next/link";
import { Milestone } from "@/components/portal/Milestone";
import { Journey, NextStep } from "@/components/portal/Path";
import { acceptance, asStage } from "@/lib/pathway";
import { stageOf } from "@/lib/stages";
import { standing } from "@/server/applications";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { progress } from "@/server/members";

export const metadata: Metadata = { title: "Members" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
/** How long after a move the home still marks it, the first time it is opened. */
const MILESTONE_DAYS = 30;

export default async function Overview() {
  const viewer = await requireViewer();
  const [st, p, notices, history] = await Promise.all([
    standing(viewer.memberId),
    progress(viewer.memberId),
    pg()<{ id: string; title: string; body: string; created_at: Date }[]>`
      select id, title, body, created_at from asylon.notices order by created_at desc limit 3`,
    pg()<{ from_stage: string | null; to_stage: string; at: Date }[]>`
      select from_stage, to_stage, at from asylon.stage_history
       where member_id = ${viewer.memberId} order by at`,
  ]);
  const member = st.member;
  const stage = stageOf(member.stage);
  // When each stage was last reached: the first stage is reached on joining.
  const reached: Record<string, Date> = { interested: member.created_at };
  for (const h of history) reached[h.to_stage] = h.at;
  const moved = history.at(-1);
  const recent =
    moved &&
    moved.to_stage === member.stage &&
    moved.from_stage !== null &&
    Date.now() - moved.at.getTime() < MILESTONE_DAYS * 86_400_000;
  const approved = st.applications.find((a) => a.status === "approved" && a.stage === member.stage);

  return (
    <>
      <header>
        <p className="label">Overview</p>
        <h1>
          {member.display_name ? `Welcome back, ${member.display_name.split(" ")[0]}.` : "Welcome."}
        </h1>
        <p className="lede">{stage.short}</p>
      </header>

      {recent && moved ? (
        <Milestone
          id={`${member.id}:${member.stage}:${moved.at.toISOString()}`}
          title={`You are now ${asStage(member.stage)}`}
          text={
            approved
              ? `The stewards accepted your application on ${fmt.format(moved.at)}: you are ${acceptance(member.stage)}. ${stage.next || stage.short}`
              : `Since ${fmt.format(moved.at)}. ${stage.next || stage.short}`
          }
        />
      ) : null}

      <NextStep standing={st} />

      <Journey standing={st} reached={reached} />

      {notices.length ? (
        <section className="panel" aria-labelledby="notices">
          <h2 id="notices">From the stewards</h2>
          <div className="stack">
            {notices.map((n) => (
              <article key={n.id}>
                <p className="label" style={{ margin: 0 }}>
                  {fmt.format(n.created_at)}
                </p>
                <h3 style={{ fontSize: "1.1rem", margin: "0.2rem 0" }}>{n.title}</h3>
                <p style={{ margin: 0, whiteSpace: "pre-line" }}>{n.body}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className="grid three" aria-label="Your records">
        <Link className="stat" href="/members/agreements">
          <span className="num">{p.signed.length}</span>
          <span>agreements signed</span>
        </Link>
        <Link className="stat" href="/members/pledges">
          <span className="num">{p.pledges}</span>
          <span>active pledges</span>
        </Link>
        <Link className="stat" href="/members/receipts">
          <span className="num">{p.entries}</span>
          <span>ledger receipts</span>
        </Link>
      </section>
    </>
  );
}
