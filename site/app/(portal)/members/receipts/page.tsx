import type { Metadata } from "next";
import Link from "next/link";
import { TableScroll } from "@/components/TableScroll";
import { PLEDGE_KIND_LABEL } from "@/lib/pledges";
import { stageOf } from "@/lib/stages";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";

export const metadata: Metadata = { title: "Receipts" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

/** Names a record by what the member knows it as: a document's title, a proposal's. */
interface Names {
  doc: Map<string, string>;
  proposal: Map<number, string>;
}

const WHAT: Record<string, (r: Record<string, unknown>, n: Names) => string> = {
  signature: (r, n) =>
    `Signed ${n.doc.get(String(r.doc)) ?? String(r.doc)}, version ${String(r.version)}`,
  signature_withdrawn: (r, n) =>
    `Withdrew your signature of ${n.doc.get(String(r.doc)) ?? String(r.doc)}`,
  key: (r) => `Proved key ${String(r.address).slice(0, 14)}…`,
  key_revoked: (r) => `Revoked key ${String(r.address).slice(0, 14)}…`,
  pledge: (r) => `Pledged: ${PLEDGE_KIND_LABEL[String(r.kind)] ?? String(r.kind)}`,
  pledge_withdrawn: () => "Withdrew a pledge",
  stage: (r) => `Became ${stageOf(String(r.to)).label.toLowerCase()}`,
  steward: (r) => (r.change === "removed" ? "No longer a steward" : "Appointed a steward"),
  ballot: (r) =>
    `${Number(r.change) > 0 ? "Changed your ballot" : "Cast a ballot"} in round ${String(r.round)} of the location vote`,
  response: (r, n) => {
    const title = n.proposal.get(Number(r.round));
    return `${Number(r.change) > 0 ? "Changed your answer" : "Answered"} on proposal ${String(r.round)}${title ? `, ${title}` : ""}`;
  },
};

export default async function Receipts() {
  const viewer = await requireViewer();
  const [rows, docs, proposals] = await Promise.all([
    pg()<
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
     where e.member_id = ${viewer.memberId} order by e.seq desc`,
    pg()<{ id: string; title: string }[]>`
      select distinct on (id) id, title from asylon.documents order by id, version desc`,
    pg()<{ id: number; title: string }[]>`
      select r.id, r.title from asylon.consent_rounds r
       where exists (select 1 from asylon.consent_responses x
                      where x.round_id = r.id and x.member_id = ${viewer.memberId})`,
  ]);
  const names: Names = {
    doc: new Map(docs.map((d) => [d.id, d.title])),
    proposal: new Map(proposals.map((p) => [p.id, p.title])),
  };
  const unfinished = rows.some((r) => !r.anchored_height);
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
                    {(WHAT[r.kind] ?? (() => r.kind))(r.record, names)}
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
                      {r.anchored_height ? "Receipt" : "Receipt (not final)"}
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
      {unfinished ? (
        <p className="muted" style={{ margin: 0 }} data-unfinished="">
          A receipt is final once its record shows a block. One downloaded before then cannot prove
          the record&apos;s time yet, so download it again once the block shows.
        </p>
      ) : null}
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
