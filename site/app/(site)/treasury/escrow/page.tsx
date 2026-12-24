import type { Metadata } from "next";
import Link from "next/link";
import { EscrowRound } from "@/components/EscrowRound";
import { PageHead } from "@/components/PageHead";
import { Words } from "@/components/Words";
import { contracts } from "@/lib/agreements";
import { trails } from "@/lib/crumbs";

export const metadata: Metadata = {
  title: "Close an escrow round",
  description:
    "Build the founding round's escrows from the circle's public keys, the file each party's wallet imports, and the one transaction that closes the round, valid only once every coin in it is signed. On a Bitcoin test network, in your own browser.",
};

export default function EscrowPage() {
  const escrow = contracts().find((c) => c.id === "founding-escrow");
  const policy = escrow?.onchain.miniscript;
  const refundAt = Number(/after\((\d+)\)/.exec(policy ?? "")?.[1]);
  if (!escrow || !policy || !refundAt)
    throw new Error("data/contracts.json: the founding escrow has no policy with a refund date");
  return (
    <>
      <PageHead
        trail={trails.escrow}
        title="Close an escrow round"
        lede="The founding round raises the money for land without anyone handing it over first. Each member's share waits in an escrow of their own, and the round closes in one transaction that spends every escrow at once, valid only once every coin in it is signed. This page builds the escrows, each party's wallet file and that transaction from the circle's public keys, in your browser, on a test network. It sends nothing anywhere."
      />
      <section className="section">
        <div className="wrap">
          <Words
            words={[
              "test network",
              "descriptor",
              "timelock",
              "sats",
              "PSBT",
              "terms",
              "change address",
            ]}
          />
          <EscrowRound policy={policy} refundAt={refundAt} />
        </div>
      </section>
      <section className="section">
        <div className="wrap grid grid-2">
          <div className="prose">
            <h2>Why one transaction</h2>
            <p>
              A round either buys the land or gives everyone their money back. If members paid in
              one at a time, the first to pay would carry the risk that the rest never do. So no
              coin moves until the whole goal is there: the closing spends every member&apos;s
              escrow together, and each signature on it covers every coin and every output. Until
              every coin is signed it moves nothing, and if anyone&apos;s coin drops out, every
              signature already made stops holding.
            </p>
            <p>
              Each escrow needs two of three keys to move, the member&apos;s, the cooperative&apos;s
              and an independent agent&apos;s, so no one of them can take it alone; after the refund
              date the member alone can take it back. The{" "}
              <Link href={`/treasury/${escrow.id}`}>escrow contract</Link> and the{" "}
              <Link href={`/charter/${escrow.agreement ?? ""}`}>escrow agreement</Link> say the
              rest.
            </p>
          </div>
          <div className="prose">
            <h2>What it does not do</h2>
            <ul>
              <li>
                It never signs a real spend. It signs only the sample circle&apos;s test keys, made
                in this page and gone when it closes; a real circle signs on its own devices.
              </li>
              <li>
                It builds on test networks only and refuses a private key or a mainnet key. The
                village&apos;s real round will be built on its own infrastructure, and each party
                will <Link href="/treasury/check">check the closing</Link> before signing it.
              </li>
              <li>
                It asks no server anything, so it finds coins only in the funding transactions it is
                given, and cannot see whether one has since been spent.
              </li>
              <li>
                It builds the closing a known circle signs together. The open form, where anyone can
                add a pledge until the goal is met, uses a signature that leaves inputs open, and is
                on the <Link href="/treasury/lab">lab</Link>&apos;s regtest run for now.
              </li>
              <li>
                It cannot know whether the land deal is good. The agent and the escrow agreement
                decide when the conditions for release are met.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
