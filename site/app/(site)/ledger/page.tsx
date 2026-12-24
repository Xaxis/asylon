import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { TableScroll } from "@/components/TableScroll";
import { listBatches } from "@/server/ledger";
import { LEDGER_SIGNERS, STAMPS_FROM, verifyLink } from "@/server/oc/stamp";

export const metadata: Metadata = {
  title: "Public ledger",
  description:
    "Every agreement, key and pledge made through Asylon, sealed into a Merkle tree at least once a day, signed by Asylon's ledger key and timestamped on Bitcoin.",
};

// Batches are sealed by a nightly job, or when it is run by hand; a few minutes' staleness costs nothing.
export const revalidate = 300;

const date = (d: Date) =>
  d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const short = (h: string) => `${h.slice(0, 12)}…${h.slice(-6)}`;
const day = (iso: string) => date(new Date(`${iso}T00:00:00Z`));
const stampsFrom = new Date(`${STAMPS_FROM}T00:00:00Z`);

export default async function LedgerPage() {
  const batches = await listBatches(90);
  const entries = batches.reduce((n, b) => n + b.leaf_count, 0);
  return (
    <>
      <PageHead
        eyebrow="Public ledger"
        title="A record no one can quietly rewrite"
        lede="Every signature, key, pledge and change of standing in the members' portal is written here as a salted fingerprint, sealed into a batch every night, and timestamped on Bitcoin. Members hold receipts that prove their own records without trusting us."
        contents={[
          { id: "batches", label: "Batches" },
          { id: "signs", label: "Who signs" },
          { id: "proves", label: "What it proves, and does not" },
          { id: "circle", label: "Decisions of the circle" },
        ]}
      />
      <section className="section">
        <div className="wrap stack" style={{ "--stack": "3rem" } as React.CSSProperties}>
          <ol className="how-steps">
            <li>
              <h2>Fingerprint</h2>
              <p>
                Each record is hashed with a random salt, kept with the record and given to the
                member in their receipt, so the public fingerprint shows nothing about what it says.
              </p>
            </li>
            <li>
              <h2>Seal</h2>
              <p>
                Every night, and sometimes more often when the job is run by hand, the new
                fingerprints are built into a Merkle tree, the same shape Certificate Transparency
                uses, and its root is chained to the batch before.
              </p>
            </li>
            <li>
              <h2>Stamp</h2>
              <p>
                The chained root goes to several independent OpenTimestamps calendars, which fold it
                into a Bitcoin transaction within hours. Asylon&apos;s ledger key also signs a short
                description of the batch, and that signature is timestamped the same way.
              </p>
            </li>
            <li>
              <h2>Check</h2>
              <p>
                A member&apos;s receipt walks from their record to that root and on to a Bitcoin
                block. <Link href="/ledger/verify">Check a receipt</Link>.
              </p>
            </li>
          </ol>

          <div>
            <h2 id="batches" style={{ fontSize: "1.5rem" }}>
              Batches
            </h2>
            <p className="muted">
              {batches.length
                ? `${batches.length} batch${batches.length === 1 ? "" : "es"} holding ${entries.toLocaleString("en-US")} entries, newest first. Tap a root to see all of it.`
                : "No batches yet. The first is sealed on the first night after someone signs."}
            </p>
            {batches.length ? (
              <p className="muted" data-proof-howto="">
                To check a day yourself, download its <code>.ots</code> file and run{" "}
                <code className="mono-break">ots verify -d &lt;root&gt; &lt;day&gt;.ots</code> with
                the OpenTimestamps client and your own Bitcoin node: it says which block holds the
                root, trusting no one.
              </p>
            ) : null}
            {batches.length ? (
              <TableScroll label="Ledger entries">
                <table className="data ledger-table">
                  <thead>
                    <tr>
                      <th scope="col">Sealed</th>
                      <th scope="col" className="num">
                        Entries
                      </th>
                      <th scope="col">Root</th>
                      <th scope="col">Bitcoin</th>
                      <th scope="col">Signed</th>
                      <th scope="col">Proof</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map((b) => (
                      <tr key={b.id}>
                        <td>{date(b.created_at)}</td>
                        <td className="num">{b.leaf_count}</td>
                        <td>
                          {/* A phone has no hover to show a title, so the whole root opens in place. */}
                          <details className="ledger-root">
                            <summary>
                              <code title={b.root}>{short(b.root)}</code>
                            </summary>
                            <span className="mono-break" data-root="">
                              {b.root}
                            </span>
                          </details>
                        </td>
                        <td>
                          {b.anchored_height ? (
                            <a href={`https://mempool.space/block/${b.anchored_height}`}>
                              Block {b.anchored_height.toLocaleString("en-US")}
                            </a>
                          ) : b.calendars.length ? (
                            <span className="muted">Pending on {b.calendars.length} calendars</span>
                          ) : (
                            <span className="muted">Not yet stamped</span>
                          )}
                        </td>
                        <td>
                          {b.stamp ? (
                            <>
                              <a href={verifyLink(b.stamp)}>Check the signature</a>
                              <br />
                              <span className="muted">
                                {b.stamp.ots?.status === "confirmed" && b.stamp.ots.block_height
                                  ? `Block ${b.stamp.ots.block_height.toLocaleString("en-US")}`
                                  : b.stamp.ots
                                    ? "Timestamp pending"
                                    : "Not yet timestamped"}
                              </span>
                            </>
                          ) : (
                            <span className="muted">
                              {b.created_at < stampsFrom ? "Before signing began" : "Not yet"}
                            </span>
                          )}
                        </td>
                        <td>
                          {b.calendars.length || b.stamp ? (
                            <ul className="ledger-files">
                              {b.calendars.length ? (
                                <li>
                                  <a href={`/api/ledger/${b.id}.ots`} download>
                                    {b.id}.ots
                                  </a>
                                </li>
                              ) : null}
                              {b.stamp ? (
                                <>
                                  <li>
                                    <a href={`/api/ledger/${b.id}.stamp`} download>
                                      {b.id}.stamp
                                    </a>
                                  </li>
                                  <li>
                                    <a href={`/api/ledger/${b.id}.json`} download>
                                      {b.id}.json
                                    </a>
                                  </li>
                                </>
                              ) : null}
                            </ul>
                          ) : (
                            <span className="muted">None yet</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
            ) : null}
          </div>

          <div className="prose">
            <h2 id="signs">Who signs</h2>
            <p>
              Since {day(STAMPS_FROM)}, each batch is also described in a short JSON file (its
              entries, its roots, when it was sealed), and Asylon&apos;s ledger key signs that file
              as an <a href="https://github.com/orangecheck/oc-stamp-protocol">OC Stamp</a>: a
              Bitcoin signature (BIP-322) whose fingerprint is itself timestamped on Bitcoin. Anyone
              can check one at stamp.ochk.io, in their own browser with nothing sent to a server, or
              with the open stamp-core library and the .stamp and .json files above.
            </p>
            <p>
              This page is what ties the key to Asylon. A signature proves that the address below
              signed exactly that file; only this page says the address is ours. The key signs
              ledger stamps and nothing else, holds no money, and belongs to no account.
            </p>
            <ul>
              {LEDGER_SIGNERS.map((s) => (
                <li key={s.address}>
                  <span className="mono-break">{s.address}</span>, from {day(s.from)}
                  {s.to ? ` to ${day(s.to)}` : ", in use"}
                </li>
              ))}
            </ul>
            <p>
              If the key is ever replaced, the new address is added here with the day it starts, and
              the old one keeps its place with the day it stopped.
            </p>
          </div>

          <div className="grid grid-2">
            <div className="prose">
              <h2 id="proves">What it proves</h2>
              <p>
                That a record existed in exactly that form by the time of a Bitcoin block, and that
                no batch has been dropped, reordered or edited since: each root commits to every one
                before it.
              </p>
            </div>
            <div className="prose">
              <h2>What it does not</h2>
              <p>
                It cannot show that a record is true, or that we recorded everything we should have.
                It is a promise kept in public, not a court. A signed stamp shows that the ledger
                key signed the file and that the file existed by a Bitcoin block, not when the key
                signed it, and it is only as good as this page&apos;s word that the key is ours. A
                member who leaves can have their records erased from our database; the fingerprint
                stays on Bitcoin, but without the salt it reveals nothing.
              </p>
            </div>
          </div>

          <div className="prose" data-decisions-link="">
            <h2 id="circle">Decisions of the circle</h2>
            <p>
              The founding circle decides by consent, and the charter writes every decision in the
              Register with its reasons. Each proposal, its count and what came of it are on{" "}
              <Link href="/ledger/decisions">their own page</Link> once it closes; the fingerprints
              of the proposal and of every answer are in the batches above.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
