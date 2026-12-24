import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "@/components/CodeBlock";
import { PageHead } from "@/components/PageHead";
import { PortalLink } from "@/components/PortalLink";
import { ReceiptCheck } from "@/components/ReceiptCheck";
import { Words } from "@/components/Words";
import { trails } from "@/lib/crumbs";

export const metadata: Metadata = {
  title: "Check a receipt",
  description: "Check an Asylon ledger receipt in your own browser, without trusting Asylon.",
};

export default function VerifyPage() {
  return (
    <>
      <PageHead
        trail={trails.receipt}
        title="Check a receipt"
        lede="A receipt proves that your record is in the public ledger exactly as it was written, and, once the day is fixed in a Bitcoin block, that no one has changed it since. Your browser does the arithmetic; the receipt never leaves this page."
      />
      <section className="section">
        <div className="wrap grid split" style={{ gap: "3rem" }}>
          <div className="prose">
            <Words words={["receipt", "salt", "Merkle tree", "OpenTimestamps"]} />
            <p>
              Members download receipts from{" "}
              <PortalLink href="/members/receipts">their receipts page</PortalLink>. Each one holds
              a record, its salt, the path up the day&apos;s Merkle tree and the OpenTimestamps
              proof for that day&apos;s root. This page checks the record up to that root; the block
              itself is the proof&apos;s to show, below.
            </p>
            <p>
              No receipt? Receipts are members&apos; own, since each holds a private record. The{" "}
              <Link href="/ledger">public ledger</Link> lists every day&apos;s root and its proof,
              which anyone can check the same way.
            </p>
            <h2>Without this page</h2>
            <p>The same check runs from the public repository with nothing but Node:</p>
            <CodeBlock>
              <code>node scripts/verify-receipt.ts receipt.json</code>
            </CodeBlock>
            <p>
              It also asks two independent block explorers for the Bitcoin block the proof names. Or
              save the proof with the checker&apos;s button once a receipt passes, and run the
              OpenTimestamps client yourself, which needs nothing from us at all:
            </p>
            <CodeBlock>
              <code>ots verify -d &lt;root&gt; asylon-receipt.ots</code>
            </CodeBlock>
            <p>
              The rules are short enough to rewrite in an afternoon: they are at the top of{" "}
              <a href="https://github.com/Xaxis/asylon/blob/main/model/src/merkle.ts">
                model/src/merkle.ts
              </a>
              .
            </p>
          </div>
          <ReceiptCheck />
        </div>
      </section>
    </>
  );
}
