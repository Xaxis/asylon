import type { Metadata } from "next";
import Link from "next/link";
import { STAGES, stageOf } from "@/lib/stages";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { getMember, profileComplete, progress } from "@/server/members";

export const metadata: Metadata = { title: "Members" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export default async function Overview() {
  const viewer = await requireViewer();
  const [member, p, notices] = await Promise.all([
    getMember(viewer.memberId),
    progress(viewer.memberId),
    pg()<{ id: string; title: string; body: string; created_at: Date }[]>`
      select id, title, body, created_at from asylon.notices order by created_at desc limit 3`,
  ]);
  const stage = stageOf(member.stage);
  const steps = [
    {
      done: profileComplete(member),
      href: "/members/profile",
      title: "Introduce yourself",
      text: "A name, where you live, and a few lines about why you are here.",
    },
    {
      done: p.skills > 0,
      href: "/members/skills",
      title: "Share your skills",
      text: "So the village can see what it already has and what it still needs.",
    },
    {
      done: p.signed.includes("letter-of-intent"),
      href: "/members/agreements",
      title: "Sign the letter of intent",
      text: "Non-binding. It says you mean it, and is anchored in Bitcoin.",
    },
    {
      done: p.checklist > 0,
      href: "/members/phase-0",
      title: "Start your own Phase 0",
      text: "The preparation every household can do now, wherever it lives.",
    },
    {
      done: p.keys > 0,
      href: "/members/keys",
      title: "Prove a Bitcoin key (optional)",
      text: "Lets you sign agreements with a key you control, not only your email.",
    },
  ];
  const left = steps.filter((s) => !s.done).length;
  const index = STAGES.findIndex((s) => s.id === member.stage);

  return (
    <>
      <header>
        <p className="label">Overview</p>
        <h1>
          {member.display_name ? `Welcome back, ${member.display_name.split(" ")[0]}.` : "Welcome."}
        </h1>
        <p className="lede">{stage.short}</p>
      </header>

      <section className="panel" aria-labelledby="path">
        <h2 id="path">Your path</h2>
        <ol className="stage-track" aria-label="Stages">
          {STAGES.filter((s) => s.id !== "alumni").map((s, i) => (
            <li key={s.id} data-state={i < index ? "past" : i === index ? "now" : "next"}>
              <span>{s.label}</span>
            </li>
          ))}
        </ol>
        {stage.next ? <p style={{ marginBottom: 0 }}>{stage.next}</p> : null}
        <p className="muted" style={{ marginBottom: 0, fontSize: "0.85rem" }}>
          At this stage since {fmt.format(member.stage_changed_at)}.
        </p>
      </section>

      <section className="panel" aria-labelledby="next">
        <h2 id="next">{left ? "Next steps" : "All first steps done"}</h2>
        <p className="muted">
          {left
            ? `${left} of ${steps.length} left. Each one takes a few minutes.`
            : "Thank you. The stewards will be in touch about calls and visits."}
        </p>
        <ul className="steps">
          {steps.map((s, i) => (
            <li key={s.href} data-done={s.done ? "" : undefined}>
              <span className="mark" aria-hidden="true">
                {s.done ? "✓" : i + 1}
              </span>
              <div>
                <p>
                  <Link href={s.href}>{s.title}</Link>
                  {s.done ? <span className="sr-only"> (done)</span> : null}
                </p>
                <p className="muted" style={{ fontSize: "0.9rem" }}>
                  {s.text}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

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
