import Link from "next/link";
import { GlobeCanvas } from "@/components/GlobeCanvas";
import { HomeCost } from "@/components/HomeCost";
import { SealDiagram } from "@/components/SealDiagram";
import { VillageCanvas } from "@/components/VillageCanvas";
import { choice } from "@/lib/choice";
import { GROUPS, globeRegions, siteData } from "@/lib/location";
import { villageSizes } from "@/lib/parcel";
import { roadmap } from "@/lib/roadmap";
import { SITE } from "@/lib/site";
import { sources } from "@/lib/sources";
import { DEFENSIBILITY, threats } from "@/lib/threats";

const QUESTIONS = [
  {
    href: "/threats",
    eyebrow: "What for",
    tint: "var(--signal)",
    title: "The dangers, weighed honestly",
    text: "Advanced AI, pandemics, nuclear war, a failing grid, a changing climate: how likely each is, how bad, and what a small village can and cannot do about it.",
  },
  {
    href: "/location",
    eyebrow: "Where",
    tint: "var(--water)",
    title: "A place chosen by rules you can rerun",
    text: "Every candidate region scored on the same criteria, with weights that come from the threats. Change them and watch the ranking move, then see what we chose and why.",
  },
  {
    href: "/village",
    eyebrow: "What it takes",
    tint: "var(--accent)",
    title: "Water, food, power and homes, sized and costed",
    text: "What 10, 30 or 100 people need to live well on their own, from sourced inputs, with the uncertainty shown.",
  },
  {
    href: "/roadmap",
    eyebrow: "How",
    tint: "var(--earth)",
    title: "A path that starts in your own home",
    text: "Phase 0 is what one household can do now. The village comes in phases after it, each one useful even if the next never happens.",
  },
];

export default function Home() {
  const all = threats();
  const data = siteData();
  const levels = [3, 2, 1, 0].map((level) => ({
    level,
    n: all.filter((t) => t.defensibility.level === level).length,
  }));
  const plan = choice();
  const chosen = plan.regions;
  const primary = chosen.find((c) => c.role === "primary");
  const backups = chosen.filter((c) => c.role === "backup");
  const countries = new Set(data.regions.map((r) => r.country)).size;
  const village = villageSizes(plan.people);
  // The sizes the roadmap builds to, in order: 10, then 30, then 100.
  const sizes = [
    ...new Set(
      roadmap().phases.flatMap((p) =>
        [p.plan_size, p.plan_size_full].filter((n): n is number => typeof n === "number"),
      ),
    ),
  ].sort((a, b) => a - b);

  return (
    <>
      <section className="hero hero-3d">
        {village ? (
          <VillageCanvas
            mode="hero"
            {...village}
            className="hero-canvas"
            label={`A village of ${village.households} homes, a common house, solar rows and fields on a ridge above Bryant Creek, Missouri, drawn on real terrain`}
          />
        ) : null}
        <div className="hero-scrim" aria-hidden="true" />
        <div className="wrap hero-content">
          {primary ? <p className="eyebrow rise">First village · {primary.region.name}</p> : null}
          <h1 className="rise">A village built to come through what comes next</h1>
          <p className="lede rise rise-2">
            An open plan for 10 to 100 people to live well, and stay as safe as practical, through
            the realistic dangers of the coming decades: advanced AI, pandemics and large-scale
            destruction. A village, not a bunker. Every number is sourced, every limit is stated,
            and anyone can check the work.
          </p>
          <p className="head-actions rise rise-3">
            <Link className="btn" href="/threats">
              Start with the threats
            </Link>
            <Link className="btn quiet" href="/join">
              Join
            </Link>
          </p>
        </div>
        {village ? (
          <div className="wrap hero-credit">
            <p>
              Real ground: a ridge above Bryant Creek, Ozark County, from{" "}
              <a href={sources().get("usgs2026_3dep")?.url}>USGS elevation data</a>. The village is
              drawn to the plan for {plan.people}: {village.households} homes, the solar rows and
              the fields. <Link href="/location/parcel">What a parcel needs</Link>
            </p>
          </div>
        ) : null}
      </section>

      <section className="answers-band" aria-label="The plan in brief">
        <div className="wrap">
          <ul className="answers">
            {primary ? (
              <li>
                <Link className="answer" href="/location">
                  <span className="answer-q">Where</span>
                  <span className="answer-a">{primary.region.name}</span>
                  <span className="answer-note">
                    Rank {primary.region.rank} of {data.regions.length} regions scored, with{" "}
                    {backups.length} backups in other countries.{" "}
                    <span className="answer-go">Why there</span>
                  </span>
                </Link>
              </li>
            ) : null}
            {sizes.length ? (
              <li>
                <Link className="answer" href="/roadmap">
                  <span className="answer-q">How many</span>
                  <span className="answer-a">{sizes.join(", then ")}</span>
                  <span className="answer-note">
                    People, in phases, each one useful even if the next never comes.{" "}
                    <span className="answer-go">The roadmap</span>
                  </span>
                </Link>
              </li>
            ) : null}
            <HomeCost />
            <li>
              <Link className="answer" href="/roadmap/phase-0">
                <span className="answer-q">When to start</span>
                <span className="answer-a">This month</span>
                <span className="answer-note">
                  Phase 0 is what one household can do now, in its own home.{" "}
                  <span className="answer-go">The checklist</span>
                </span>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      <section className="section" aria-label="The plan in four questions">
        <div className="wrap grid grid-2">
          {QUESTIONS.map((q, i) => (
            <Link
              key={q.href}
              href={q.href}
              className="card question"
              style={{ "--tint": q.tint } as React.CSSProperties}
            >
              <span className="q-num" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <p className="eyebrow">{q.eyebrow}</p>
              <h2>{q.title}</h2>
              <p className="muted">{q.text}</p>
              <span className="q-go" aria-hidden="true">
                →
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="limits">
        <div className="wrap limits-grid">
          <div className="prose">
            <h2 id="limits">What a village can do, and what it cannot</h2>
            <p>
              Of the {all.length} threats, a well-prepared village can fully or largely protect its
              members from {(levels[0]?.n ?? 0) + (levels[1]?.n ?? 0)}. For {levels[2]?.n ?? 0} it
              can only soften the harm, and for {levels[3]?.n ?? 0} it can change nothing at all. We
              say which is which, because a plan that oversells safety is not a plan.
            </p>
            <p>
              <Link href="/threats">See every threat, its odds and its limits</Link>
            </p>
          </div>
          <figure className="defense-bar limits-panel">
            <dl className="limits-nums">
              {[
                { n: (levels[0]?.n ?? 0) + (levels[1]?.n ?? 0), label: "protected", cls: "d2" },
                { n: levels[2]?.n ?? 0, label: "softened", cls: "d1" },
                { n: levels[3]?.n ?? 0, label: "beyond reach", cls: "d0" },
              ].map((k) => (
                <div key={k.label}>
                  <dt>
                    <span className={`swatch ${k.cls}`} aria-hidden="true" />
                    {k.label}
                  </dt>
                  <dd>{k.n}</dd>
                </div>
              ))}
            </dl>
            <div
              className="defense-track"
              role="img"
              aria-label={levels.map((l) => `${DEFENSIBILITY[l.level]?.short}: ${l.n}`).join(", ")}
            >
              {levels.map((l) =>
                l.n ? (
                  <span
                    key={l.level}
                    className={`defense-seg d${l.level}`}
                    style={{ flexGrow: l.n }}
                  />
                ) : null,
              )}
            </div>
            <figcaption className="defense-legend">
              {levels.map((l) => (
                <span key={l.level} className="tm-key">
                  <span className={`swatch d${l.level}`} aria-hidden="true" />
                  {DEFENSIBILITY[l.level]?.short} ({l.n})
                </span>
              ))}
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="section where-band" aria-labelledby="where">
        <div className="wrap where-grid">
          <GlobeCanvas
            regions={globeRegions()}
            label={`A globe of the ${data.regions.length} scored regions; the chosen region and its two backups are highlighted.`}
          />
          <div className="stack" style={{ "--stack": "1.25rem" } as React.CSSProperties}>
            <div className="prose">
              <h2 id="where">Where</h2>
              <p>
                {data.regions.length} regions in {countries} countries, scored on protection and on
                whether ordinary people can actually settle there. The first village goes where it
                can be built now; two backups abroad are chosen to fail for different reasons.
              </p>
            </div>
            <ol className="leaders stacked">
              {chosen.map((c) => (
                <li key={c.id}>
                  <Link
                    className={`card ${c.role === "primary" ? "chosen" : "backup"}`}
                    href={`/location/${c.id}`}
                  >
                    <p className="eyebrow">
                      {c.role === "primary" ? "Chosen" : "Backup"} · {GROUPS[c.region.group]}
                    </p>
                    <h3>{c.region.name}</h3>
                    <p>{c.headline}</p>
                    <p className="muted">
                      Rank {c.region.rank} · overall {c.region.overall.toFixed(1)}
                    </p>
                  </Link>
                </li>
              ))}
            </ol>
            <p>
              <Link href="/location#choice">
                Why these, what argues against them, and what a parcel needs
              </Link>
            </p>
          </div>
        </div>
      </section>

      <section className="section trust-band" aria-labelledby="trust">
        <div className="wrap grid grid-2 trust-grid">
          <div className="prose">
            <h2 id="trust">Trust that does not depend on us</h2>
            <p>
              Every agreement is a plain text whose fingerprint is sealed into a public ledger
              anchored to Bitcoin, so anyone can prove what was signed and when. Shared money sits
              behind several keys held by several people, with timelocked paths back to its owners.
              You never have to take our word for it.
            </p>
            <p>
              <Link href="/ledger">The public ledger</Link> ·{" "}
              <Link href="/treasury">The treasury</Link> · <Link href="/charter">The charter</Link>
            </p>
          </div>
          <SealDiagram />
        </div>
      </section>

      <section className="section closing" aria-labelledby="open">
        <div className="wrap closing-inner">
          <h2 id="open">Open all the way down</h2>
          <p className="lede">
            The research, the data, the scoring rules and this site are public and free to reuse. If
            a number is wrong, you can find where it came from and tell us; if a weight is a
            judgement, it is labelled as one.
          </p>
          <p className="head-actions">
            <Link className="btn" href="/research">
              Read the research
            </Link>
            <a className="btn quiet" href={SITE.repo}>
              The source
            </a>
            <Link className="btn quiet" href="/join">
              Join
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
