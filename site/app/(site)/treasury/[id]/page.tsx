import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CodeBlock } from "@/components/CodeBlock";
import { PageHead } from "@/components/PageHead";
import { SourceList } from "@/components/SourceList";
import { TableScroll } from "@/components/TableScroll";
import { type Word, Words, wordsIn } from "@/components/Words";
import { contracts, contractTests, PHASES } from "@/lib/agreements";
import { trails } from "@/lib/crumbs";
import { pathLock, pathSigners } from "@/lib/keys";
import styles from "../treasury.module.css";

const CONTRACT_WORDS: Word[] = [
  "multisig",
  "timelock",
  "descriptor",
  "PSBT",
  "watch-only",
  "xpub",
  "txid",
  "Lightning",
  "watchtower",
  "Ricardian",
  "Merkle tree",
  "OpenTimestamps",
  "SegWit and Taproot",
  "assurance contract",
  "sats",
];

export const dynamicParams = false;

export function generateStaticParams() {
  return contracts().map((c) => ({ id: c.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const c = contracts().find((x) => x.id === id);
  return c ? { title: c.name, description: c.plain } : {};
}

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = contracts().find((x) => x.id === id);
  if (!c) notFound();
  const pairs = c.failure_modes.map((f, i) => ({ f, m: c.mitigations[i] ?? "" }));
  const code = [
    c.onchain.policy ? ["Policy", c.onchain.policy] : null,
    c.onchain.descriptor_wsh ? ["Descriptor (SegWit)", c.onchain.descriptor_wsh] : null,
    c.onchain.taproot ? ["Descriptor (Taproot)", c.onchain.taproot] : null,
  ].filter((x): x is [string, string] => x !== null);
  // The fold names only the words this contract's own text uses.
  const words = wordsIn(
    JSON.stringify([
      c.name,
      c.plain,
      c.purpose,
      c.onchain.enforces,
      c.onchain.mechanism,
      c.legal,
      c.tools,
      c.failure_modes,
      c.mitigations,
      c.records,
      code.map(([label]) => label),
    ]),
    CONTRACT_WORDS,
  );
  // An absolute date in a path is the example the contract is written and tested with.
  const dated = (c.onchain.paths ?? []).some((p) => /\d{4}-\d{2}-\d{2}/.test(p.timelock ?? ""));
  return (
    <>
      <PageHead
        trail={trails.contract(c, PHASES[c.phase]?.short ?? `Phase ${c.phase}`)}
        title={c.name}
        lede={c.plain}
      />
      <section className="section">
        <div className="wrap stack" style={{ "--stack": "2.5rem" } as React.CSSProperties}>
          {words.length ? <Words words={words} /> : null}
          <dl className="facts">
            <div>
              <dt>Purpose</dt>
              <dd className="facts-text">{c.purpose}</dd>
            </div>
            <div>
              <dt>Parties</dt>
              <dd className="facts-text">{c.parties.join(", ")}</dd>
            </div>
            <div>
              <dt>Tools</dt>
              <dd className="facts-text">{c.tools.join(", ")}</dd>
            </div>
            <div>
              <dt>Maturity</dt>
              <dd className="facts-text">
                {c.maturity === "production"
                  ? "Built with tools in wide use"
                  : "Experimental: its tools are new"}
              </dd>
            </div>
            {c.phase >= 1 ? (
              <div>
                <dt>Status</dt>
                <dd className="facts-text" data-status="">
                  {c.id in contractTests().byContract
                    ? "Every way to spend it has been tried on a private test chain. "
                    : ""}
                  It holds no money yet: it is first used in{" "}
                  {PHASES[c.phase]?.label ?? `Phase ${c.phase}`}.
                </dd>
              </div>
            ) : null}
          </dl>

          <div className="grid grid-2">
            <div className="limit">
              <h2>What Bitcoin enforces</h2>
              <p>{c.onchain.enforces}</p>
              <p className="muted">{c.onchain.mechanism}</p>
            </div>
            <div className="limit">
              <h2>What the agreement enforces</h2>
              <p>{c.legal.enforces}</p>
              <p className="muted">{c.legal.document}</p>
              {c.agreement ? (
                <p>
                  <Link href={`/charter/${c.agreement}`}>Read the draft agreement</Link>
                </p>
              ) : null}
            </div>
          </div>

          {c.onchain.paths?.length ? (
            <div>
              <h2 className={styles.sub}>Who can move it, and when</h2>
              {c.onchain.miniscript && c.onchain.miniscript !== "pk(member)" ? (
                <p>
                  <Link href={`/treasury/lab?c=${c.id}`}>Try this contract on a test network</Link>:
                  fund it with test coins and spend it by each path below.
                </p>
              ) : null}
              <TableScroll>
                <table className="data">
                  <thead>
                    <tr>
                      <th scope="col">Signers</th>
                      <th scope="col">Only after</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.onchain.paths.map((p) => (
                      <tr key={`${p.signers}-${p.timelock}`}>
                        <td>{pathSigners(p.signers)}</td>
                        <td>{p.timelock ? pathLock(p.timelock) : "At any time"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
              {dated ? (
                <p className="muted" data-example-dates="">
                  The dates are examples, the ones this contract is written and tested with. A real
                  one takes its dates from the agreement when it is made.
                </p>
              ) : null}
            </div>
          ) : null}

          <div>
            <h2 className={styles.sub}>What can go wrong</h2>
            <TableScroll>
              <table className="data">
                <thead>
                  <tr>
                    <th scope="col">Failure</th>
                    <th scope="col">What limits the harm</th>
                  </tr>
                </thead>
                <tbody>
                  {pairs.map((p) => (
                    <tr key={p.f}>
                      <th scope="row">{p.f}</th>
                      <td>{p.m}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            {c.mitigations.some((m) => /portal reminders/i.test(m)) ? (
              <p data-reminders-link="">
                Members can <Link href="/members/reminders">set refresh reminders</Link> in the
                portal: it emails them before a lock opens, knowing only the lock&apos;s length and
                the day the coins last moved, never the wallet.
              </p>
            ) : null}
          </div>

          <div className="prose">
            <h2>The clause</h2>
            <blockquote>{c.legal.clause}</blockquote>
            <h2>What gets recorded</h2>
            <ul>
              {c.records.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            {code.length ? (
              <>
                <h2>The code</h2>
                {code.map(([label, text]) => (
                  <div key={label}>
                    <p className="label">{label}</p>
                    <CodeBlock>
                      <code>{text}</code>
                    </CodeBlock>
                  </div>
                ))}
              </>
            ) : null}
            <p>
              <Link href="/treasury">All arrangements</Link> ·{" "}
              <Link href="/research/bitcoin-contracts">The research behind them</Link>
            </p>
          </div>
          <SourceList keys={c.sources} />
        </div>
      </section>
    </>
  );
}
