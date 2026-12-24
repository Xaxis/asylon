import { daysInWords } from "@asylon/model";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Cites } from "@/components/Cites";
import { HowJoining, howJoiningSources } from "@/components/HowJoining";
import { LandAsked } from "@/components/LandAsked";
import { MoneyPath } from "@/components/MoneyPath";
import { PageHead } from "@/components/PageHead";
import { PortalLink } from "@/components/PortalLink";
import { SourceList } from "@/components/SourceList";
import { choice } from "@/lib/choice";
import { readJson } from "@/lib/repo";
import { STAGES } from "@/lib/stages";
import { readSettings } from "@/server/settings";

export const metadata: Metadata = {
  title: "Join",
  description:
    "How to take part in Asylon: a path from reading to residence. Nothing is paid in Phase 0; after that, what a household would pay, when, who holds it and what is at risk.",
};

interface SkillGroup {
  id: string;
  label: string;
  skills: { id: string; label: string }[];
}

const NOT = [
  "Money in Phase 0. Nothing on this site asks for money, and a pledge in the portal moves none.",
  "Your seed words or private keys. You hold your own; the portal only checks a signature you make.",
  "Anything binding before a lawyer has reviewed it. Everything you can sign now says plainly that it binds no one.",
  "To publish where you live. The directory shows only what you choose to share, and only to other members.",
];

export default async function JoinPage() {
  const c = choice(await readSettings());
  const groups = readJson<{ groups: SkillGroup[] }>("data/skills.json").groups;
  const target = readJson<{
    target: { start_days: number; goal_days: number; sources: string[] };
  }>("data/phase0.json").target;
  const ask: [string, ReactNode][] = [
    ["honesty", "Honesty about who you are, what you can do and what you can commit."],
    [
      "phase0",
      <>
        Your own Phase 0: a household that could manage {daysInWords(target.start_days)} on its own
        to start, and {daysInWords(target.goal_days)} as the goal.
        <Cites keys={target.sources} /> It is worth doing whatever comes of the village.{" "}
        <Link href="/roadmap/phase-0">The checklist</Link>
      </>,
    ],
    [
      "time",
      "Time on calls and, later, on the land, getting to know the people you might live beside.",
    ],
    [
      "skills",
      `Your skills, taught to others. A village of ${c.people} cannot afford a skill that only one person holds.`,
    ],
  ];
  const path = STAGES.filter((s) => s.id !== "alumni");
  return (
    <>
      <PageHead
        eyebrow="Join"
        title="A way in, with the money in plain sight"
        lede="Joining starts with reading and costs nothing. You move along at your own pace, and the founding circle forms by mutual consent. Money comes later and in a set order: the cooperative forms first, then a small founding fund that can be lost, then your share of the land in an escrow of your own, which you alone can take back after a set date if the land is not bought."
        contents={[
          { id: "cost", label: "What it would cost" },
          { id: "path", label: "The path" },
          { id: "how", label: "How joining works" },
          { id: "money", label: "Your money, step by step" },
          { id: "ask", label: "What we ask" },
          { id: "skills", label: "Skills" },
          { id: "start", label: "Start" },
        ]}
      >
        <p className="head-actions">
          <PortalLink className="btn if-out" href="/signin">
            Create an account
          </PortalLink>
          <PortalLink className="btn if-in" href="/members">
            Your next step
          </PortalLink>
          <Link className="btn quiet" href="/roadmap/phase-0">
            Start your Phase 0
          </Link>
        </p>
      </PageHead>

      <section className="section" aria-labelledby="cost">
        <div className="wrap">
          <h2 id="cost">What it would cost your household</h2>
          <MoneyPath variant="summary" href="#money" />
          <LandAsked c={c} />
        </div>
      </section>

      <section className="section" aria-labelledby="path">
        <div className="wrap stack" style={{ "--stack": "1.5rem" } as React.CSSProperties}>
          <h2 id="path">The path</h2>
          <div>
            <ol className="stage-path">
              {path.map((s, i) => (
                <li key={s.id}>
                  <p className="stage-num" aria-hidden="true">
                    {i + 1}
                  </p>
                  <h3>{s.label}</h3>
                  <p>{s.short}</p>
                  {s.next ? <p className="muted stage-next">Next: {s.next}</p> : null}
                </li>
              ))}
            </ol>
          </div>
          <p className="muted narrow">
            You move yourself from interested to correspondent. After that, you apply for each stage
            once its published steps are done, and the stewards decide, with a note that you can
            read. Every decision names the written criterion it rests on, and the criteria are the
            same for everyone: the charter, taking part, skills, the means to pay the share, or to
            pay part of it in building hours at a rate the co-operative will publish, living in the
            village through a provisional year, and conduct that bears on others&apos; safety.
            &ldquo;Fit&rdquo; is never a reason. <a href="#how">How joining works</a>
          </p>
        </div>
      </section>

      <HowJoining />

      <section className="section" aria-labelledby="money">
        <div className="wrap">
          <MoneyPath />
        </div>
      </section>

      <section className="section" aria-label="What we ask, and what we will not">
        <div className="wrap grid grid-2">
          <div className="limit defend">
            <h2 id="ask">What we ask</h2>
            <ul>
              {ask.map(([k, a]) => (
                <li key={k}>{a}</li>
              ))}
            </ul>
          </div>
          <div className="limit">
            <h2>What we will not ask</h2>
            <ul>
              {NOT.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="skills">
        <div className="wrap stack" style={{ "--stack": "1.5rem" } as React.CSSProperties}>
          <div className="prose">
            <h2 id="skills">Skills the village will need</h2>
            <p>
              Nobody needs all of them, and most can be learned. In the portal you can say which you
              have and at what level, so the founding circle can see where the gaps are.{" "}
              <Link href="/roadmap/skills">How many of each the village needs, and when</Link>
            </p>
          </div>
          <div className="grid grid-2 skill-groups">
            {groups.map((g) => (
              <div key={g.id}>
                <h3>{g.label}</h3>
                <ul className="chips">
                  {g.skills.map((s) => (
                    <li key={s.id} className="chip">
                      {s.label}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="start">
        <div className="wrap">
          <div className="prose">
            <h2 id="start">Start</h2>
            <p className="if-in">
              You are signed in. Your portal shows where you are on the path, what is waiting for
              you, and the next step.
            </p>
            <p className="if-in">
              <PortalLink className="btn" href="/members">
                Your next step
              </PortalLink>
            </p>
            <p className="if-out">
              Sign in with your email: we send a one-time code, there is no password to keep. Your
              profile, skills and signatures are yours to export or delete at any time; the{" "}
              <Link href="/privacy">privacy notice</Link> says exactly what is stored. Read the{" "}
              <Link href="/charter">charter</Link> and the <Link href="/treasury">treasury</Link>{" "}
              first if you want to know what you would be joining.
            </p>
            <p className="if-out">
              <PortalLink className="btn" href="/signin">
                Create an account
              </PortalLink>
            </p>
          </div>
        </div>
      </section>

      <section className="section" aria-label="Sources">
        <div className="wrap">
          <SourceList keys={[...target.sources, ...howJoiningSources()]} />
        </div>
      </section>
    </>
  );
}
