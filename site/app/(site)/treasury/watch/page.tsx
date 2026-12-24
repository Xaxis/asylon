import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { WatchOnly } from "@/components/WatchOnly";
import { Words } from "@/components/Words";
import { contracts, labContracts } from "@/lib/agreements";
import { trails } from "@/lib/crumbs";
import { GAP, MAX_INDEX } from "@/lib/watch";

export const metadata: Metadata = {
  title: "Watch a contract",
  description:
    "See what a village contract holds on a Bitcoin test network from its public descriptor alone: the balance, how long each coin has sat, when each timelock opens, and when a refresh is due.",
};

export default function WatchPage() {
  const treasury = contracts().find((c) => c.id === "treasury");
  const rule = treasury?.refresh;
  if (!rule) throw new Error("data/contracts.json: the treasury has no refresh rule");
  const names = Object.fromEntries(labContracts().map((c) => [c.id, c.name]));
  return (
    <>
      <PageHead
        trail={trails.watch}
        title="Watch a contract"
        lede="Anyone holding a contract's public descriptor can see what it holds without any of its keys: the balance, how long each coin has sat, when each timelock opens, and when the coins must be moved to keep a lock closed. This page shows that on a test network, until the village has real funds to watch."
      />
      <section className="section">
        <div className="wrap">
          <Words words={["descriptor", "test network", "timelock", "sats"]} />
          <WatchOnly rule={rule} names={names} />
        </div>
      </section>
      <section className="section">
        <div className="wrap grid grid-2">
          <div className="prose">
            <h2>Why refresh</h2>
            <p>
              The village treasury lets three of five council members spend at any time, two of them
              once a coin has sat unmoved for about {Math.round(rule.older / 144)} days, and outside
              recovery holders only after much longer. The longer paths are for when keys are lost
              or the council is gone. While the council works, it moves the coins back into the
              treasury every {rule.every_days} days or so, which starts every lock again and proves
              each key still signs. A watcher that knows the descriptor can see when a refresh is
              late before any lock opens.{" "}
              <Link href="/treasury/treasury">The treasury in full</Link>.
            </p>
          </div>
          <div className="prose">
            <h2>What it does not show</h2>
            <ul>
              <li>
                This page watches test networks only. It refuses a private key and a mainnet key or
                address, and it cannot tell a real descriptor written with bare public keys from a
                test one: paste only descriptors made for testing. The village&apos;s real
                descriptors stay off public pages and hosts, and its members will watch them on the
                village&apos;s own infrastructure.
              </li>
              <li>
                It runs in your browser. The descriptor never reaches Asylon, but the test
                network&apos;s public explorer (mempool.space or mutinynet.com) is asked about each
                address, so it learns the addresses.
              </li>
              <li>
                A descriptor with many addresses is read until {GAP} in a row have never been used,
                up to {MAX_INDEX} on each of its receive and change chains.
              </li>
              <li>
                It reads coins, not intentions: who is owed them, and why, is the agreement&apos;s
                job.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
