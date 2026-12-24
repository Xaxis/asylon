import type { Metadata } from "next";
import Link from "next/link";
import { MoneyPath } from "@/components/MoneyPath";
import { PageHead } from "@/components/PageHead";
import { contracts, PHASES } from "@/lib/agreements";
import { phaseAnchor } from "@/lib/crumbs";
import styles from "./treasury.module.css";

export const metadata: Metadata = {
  title: "Treasury and agreements",
  description:
    "Every arrangement the village makes about money, each in two halves: what Bitcoin enforces by itself, and what a signed agreement and a court enforce.",
};

export default function TreasuryPage() {
  const all = contracts();
  const phases = [...new Set(all.map((c) => c.phase))].sort();
  return (
    <>
      <PageHead
        eyebrow="Treasury"
        title="Money no single person can take, and promises anyone can check"
        lede="Every arrangement the village makes about money comes in two halves. A Bitcoin contract enforces what keys and time can enforce, built so that no single person, device maker or disaster can take the money. A plain-language agreement, bound to it by its fingerprint, covers what only people and courts can: intentions, duties and fairness. Neither makes money safe from every loss, and each arrangement below says what can go wrong."
        contents={[
          { id: "household", label: "What a household pays" },
          { id: "contracts", label: "Every arrangement, by phase" },
          ...phases.map((p) => ({ id: phaseAnchor(p), label: PHASES[p]?.label ?? `Phase ${p}` })),
        ]}
      >
        <p className="head-actions">
          <Link className="btn" href="/treasury/lab">
            Try the contracts on a test network
          </Link>
          <Link className="btn quiet" href="/treasury/watch">
            Watch a contract
          </Link>
          <Link className="btn quiet" href="/treasury/check">
            Check a spend
          </Link>
          <Link className="btn quiet" href="/treasury/escrow">
            Close an escrow round
          </Link>
        </p>
      </PageHead>
      <section className="section">
        <div className="wrap stack" style={{ "--stack": "2.5rem" } as React.CSSProperties}>
          <ol className="how-steps">
            <li>
              <h2>No single key</h2>
              <p>
                Shared money needs several signers, and every signer holds their own key. Losing one
                key, or one person, loses nothing.
              </p>
            </li>
            <li>
              <h2>Time as a backstop</h2>
              <p>
                If signers vanish, a timelock opens a slower recovery path after a set delay, so
                losing the signers need not lose the funds, and no one can take that path quickly.
              </p>
            </li>
            <li>
              <h2>Words bound to code</h2>
              <p>
                Each contract is named in a signed agreement whose SHA-256 is in the public ledger,
                so a court can read what the keys were meant to do.
              </p>
            </li>
            <li>
              <h2>Honest about limits</h2>
              <p>
                Bitcoin cannot judge whether a duty was done. Where judgement is needed, the
                agreement and its arbitration clause decide.
              </p>
            </li>
          </ol>

          <div className="stack" style={{ "--stack": "1.25rem" } as React.CSSProperties}>
            <h2 id="household">What a household pays</h2>
            <MoneyPath variant="summary" href="/join#money" />
          </div>

          <div className="prose">
            <h2 id="contracts">Every arrangement, by phase</h2>
            <p>
              Each card is one contract: what Bitcoin enforces, what the signed agreement adds, and
              what can go wrong.
            </p>
          </div>
          {phases.map((p) => (
            <section key={p} className={styles.phase} aria-labelledby={phaseAnchor(p)}>
              <h3 id={phaseAnchor(p)}>{PHASES[p]?.label ?? `Phase ${p}`}</h3>
              <div className="grid grid-3 contract-grid">
                {all
                  .filter((c) => c.phase === p)
                  .map((c) => (
                    <Link key={c.id} className="card contract-card" href={`/treasury/${c.id}`}>
                      <p className="contract-tags">
                        <span className="tag">
                          {c.maturity === "production" ? "Tools in wide use" : "Experimental"}
                        </span>
                        {c.phase >= 1 ? <span className="tag">Holds no money yet</span> : null}
                      </p>
                      <h3>{c.name}</h3>
                      <p className="muted">{c.purpose}</p>
                    </Link>
                  ))}
              </div>
            </section>
          ))}

          <div className="prose">
            <p>
              Every descriptor here was compiled with two independent Miniscript libraries and
              checked to match its policy, and every way to spend each one has been spent on a
              private test chain. The reasoning is in the{" "}
              <Link href="/research/bitcoin-contracts">Bitcoin contracts research</Link>.
            </p>
            <p>
              Nothing on this site is an offer to sell, or a request to buy, a membership or any
              other interest. The first money moves only in Phase 1, from members of the cooperative
              the founding circle has formed, on terms a securities lawyer has approved in writing.
              The founding fund pays for the checks on land: it buys no share, earns nothing and can
              be lost.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
