import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { PortalLink } from "@/components/PortalLink";
import { readJson } from "@/lib/repo";
import { STAGES } from "@/lib/stages";

export const metadata: Metadata = {
  title: "Join",
  description:
    "How to take part in Asylon: a path from reading to residence that costs nothing until there is land, and never asks you to trust anyone with your money.",
};

interface SkillGroup {
  id: string;
  label: string;
  skills: { id: string; label: string }[];
}

const ASK = [
  "Honesty about who you are, what you can do and what you can commit.",
  "Your own Phase 0: a household that could manage a month on its own. It is worth doing whatever comes of the village.",
  "Time on calls and, later, on the land, getting to know the people you might live beside.",
  "Your skills, taught to others. A village of 30 cannot afford a skill that only one person holds.",
];
const NEVER = [
  "Money before the founding. Then it is asked only of members of the cooperative, on terms a securities lawyer has approved in writing, and capital waits in an escrow that you alone can take back after a set date if the land purchase does not close.",
  "Your keys. You hold your own; no arrangement here lets anyone move your funds alone.",
  "Anything binding before a lawyer has reviewed it. Everything you can sign now says plainly that it binds no one.",
  "To publish where you live. The directory shows only what you choose to share, and only to other members.",
];

export default function JoinPage() {
  const groups = readJson<{ groups: SkillGroup[] }>("data/skills.json").groups;
  const path = STAGES.filter((s) => s.id !== "alumni");
  return (
    <>
      <PageHead
        eyebrow="Join"
        title="A way in that never asks you to trust us with your money"
        lede="Joining starts with reading and costs nothing. You move along at your own pace, and the founding circle forms by mutual consent. Money moves only at the founding, into an escrow that you can take back yourself if the land purchase does not close."
      >
        <p className="head-actions">
          <PortalLink className="btn" href="/signin">
            Create an account
          </PortalLink>
          <Link className="btn quiet" href="/roadmap/phase-0">
            Start your Phase 0
          </Link>
        </p>
      </PageHead>

      <section className="section" aria-labelledby="path">
        <div className="wrap stack" style={{ "--stack": "1.5rem" } as React.CSSProperties}>
          <h2 id="path">The path</h2>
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
          <p className="muted narrow">
            You move yourself from interested to correspondent. After that, the stewards and the
            people already further along invite you onward, by consent, with a note that you can
            read. Every such decision names the written criterion it rests on, and the criteria are
            the same for everyone: the charter, taking part, skills, and the means to pay the share
            or an agreed way to work it off.
          </p>
        </div>
      </section>

      <section className="section" aria-label="What we ask, and what we never will">
        <div className="wrap grid grid-2">
          <div className="limit defend">
            <h2>What we ask</h2>
            <ul>
              {ASK.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
          <div className="limit">
            <h2>What we never ask</h2>
            <ul>
              {NEVER.map((a) => (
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
              have and at what level, so the founding circle can see where the gaps are.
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
        <div className="wrap prose">
          <h2 id="start">Start</h2>
          <p>
            Sign in with your email: we send a one-time code, there is no password to keep. Your
            profile, skills and signatures are yours to export or delete at any time; the{" "}
            <Link href="/privacy">privacy notice</Link> says exactly what is stored. Read the{" "}
            <Link href="/charter">charter</Link> and the <Link href="/treasury">treasury</Link>{" "}
            first if you want to know what you would be joining.
          </p>
          <p>
            <PortalLink className="btn" href="/signin">
              Create an account
            </PortalLink>
          </p>
        </div>
      </section>
    </>
  );
}
