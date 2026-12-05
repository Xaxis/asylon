import type { Metadata } from "next";
import Link from "next/link";
import { TableScroll } from "@/components/TableScroll";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";

export const metadata: Metadata = { title: "Receipts" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

const WHAT: Record<string, (r: Record<string, unknown>) => string> = {
  signature: (r) => `Signed ${String(r.doc)} v${String(r.version)}`,
  signature_withdrawn: (r) => `Withdrew signature of ${String(r.doc)}`,
  key: (r) => `Proved key ${String(r.address).slice(0, 14)}…`,
  key_revoked: (r) => `Revoked key ${String(r.address).slice(0, 14)}…`,
  pledge: (r) => `Pledged (${String(r.kind)})`,
  pledge_withdrawn: () => "Withdrew a pledge",
  stage: (r) => `Became ${String(r.to)}`,
  steward: (r) => (r.change === "removed" ? "No longer a steward" : "Appointed a steward"),
  ballot: (r) =>
    `${Number(r.change) > 0 ? "Changed your ballot" : "Cast a ballot"} in round ${String(r.round)}`,
  response: (r) =>
    `${Number(r.change) > 0 ? "Changed your answer" : "Answered"} on proposal ${String(r.round)}`,
};

export default async function Receipts() {
  const viewer = await requireViewer();
  const rows = await pg()<
    {
      seq: number;
      kind: string;
      record: Record<string, unknown>;
      leaf: string;
      created_at: Date;
      batch_id: string | null;
      anchored_height: number | null;
    }[]
  >`
    select e.seq, e.kind, e.record, e.leaf, e.created_at, e.batch_id, b.anchored_height
      from asylon.ledger_entries e left join asylon.ledger_batches b on b.id = e.batch_id
     where e.member_id = ${viewer.memberId} order by e.seq desc`;
  return (
    <>
      <header>
        <p className="label">Receipts</p>
        <h1>Your records, anchored in Bitcoin</h1>
        <p className="lede">
          Every record here is hashed with a private salt into a daily batch. The batch&apos;s root
          is timestamped on the Bitcoin blockchain through OpenTimestamps. Your receipt holds
          everything needed to prove the record existed, in exactly this form, by that block. It
          never has to be checked by us.
        </p>
      </header>
      {rows.length ? (
        <TableScroll label="Receipts table" className="panel" style={{ padding: 0 }}>
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Record</th>
                <th scope="col">When (UTC)</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="sr-only">Receipt</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.seq}>
                  <td>
                    {(WHAT[r.kind] ?? (() => r.kind))(r.record)}
                    <br />
                    <code className="coord">leaf {r.leaf.slice(0, 12)}…</code>
                  </td>
                  <td>{fmt.format(r.created_at)}</td>
                  <td>
                    {r.anchored_height ? (
                      <a
                        className="tag defend"
                        href={`https://mempool.space/block/${r.anchored_height}`}
                      >
                        Block {r.anchored_height.toLocaleString("en-US")}
                      </a>
                    ) : r.batch_id ? (
                      <span className="tag soften">Stamped, awaiting a block</span>
                    ) : (
                      <span className="tag">In tonight&apos;s batch</span>
                    )}
                  </td>
                  <td>
                    <a className="btn small quiet" href={`/members/receipts/${r.seq}`} download>
                      Receipt
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      ) : (
        <p className="muted">
          No records yet. Signing an agreement, proving a key or recording a pledge each makes one.
        </p>
      )}
      <section className="panel stack">
        <h2>Checking a receipt yourself</h2>
        <ol className="stack" style={{ margin: 0, paddingLeft: "1.2rem" }}>
          <li>
            Open it in the <Link href="/ledger/verify">receipt checker</Link>. It runs in your
            browser and sends nothing anywhere.
          </li>
          <li>
            Or, from the public repository, run{" "}
            <code>node scripts/verify-receipt.ts asylon-receipt.json</code>.
          </li>
          <li>
            For the Bitcoin step, save the receipt&apos;s <code>ots</code> field as a file and run{" "}
            <code>ots verify -d &lt;root&gt; file.ots</code> with the OpenTimestamps client and your
            own node.
          </li>
        </ol>
      </section>
    </>
  );
}
