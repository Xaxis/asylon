import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { TableScroll } from "@/components/TableScroll";
import { listBatches } from "@/server/ledger";

export const metadata: Metadata = {
  title: "Public ledger",
  description:
    "Every agreement, key and pledge made through Asylon, sealed into a Merkle tree at least once a day and timestamped on Bitcoin.",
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

export default async function LedgerPage() {
  const batches = await listBatches(90);
  const entries = batches.reduce((n, b) => n + b.leaf_count, 0);
  return (
    <>
      <PageHead
        eyebrow="Public ledger"
        title="A record no one can quietly rewrite"
        lede="Every signature, key, pledge and change of standing in the members' portal is written here as a salted fingerprint, sealed into a batch every night, and timestamped on Bitcoin. Members hold receipts that prove their own records without trusting us."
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
                into a Bitcoin transaction within hours.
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
            <h2 style={{ fontSize: "1.5rem" }}>Batches</h2>
            <p className="muted">
              {batches.length
                ? `${batches.length} batch${batches.length === 1 ? "" : "es"} holding ${entries.toLocaleString("en-US")} entries, newest first.`
                : "No batches yet. The first is sealed on the first night after someone signs."}
            </p>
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
                      <th scope="col">Proof</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map((b) => (
                      <tr key={b.id}>
                        <td>{date(b.created_at)}</td>
                        <td className="num">{b.leaf_count}</td>
                        <td>
                          <code title={b.root}>{short(b.root)}</code>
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
                          {b.calendars.length ? (
                            <a href={`/api/ledger/${b.id}.ots`} download>
                              {b.id}.ots
                            </a>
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

          <div className="grid grid-2">
            <div className="prose">
              <h2>What it proves</h2>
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
                It is a promise kept in public, not a court. A member who leaves can have their
                records erased from our database; the fingerprint stays on Bitcoin, but without the
                salt it reveals nothing.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
