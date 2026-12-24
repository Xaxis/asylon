import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { SpendCheck } from "@/components/SpendCheck";
import { Words } from "@/components/Words";
import { labContracts } from "@/lib/agreements";
import { trails } from "@/lib/crumbs";

export const metadata: Metadata = {
  title: "Check a spend",
  description:
    "Read a proposed Bitcoin spend (a PSBT) against the contract it spends and the payments its resolution allows, in your own browser, and see every difference before anyone signs.",
};

export default function CheckPage() {
  const names = Object.fromEntries(labContracts().map((c) => [c.id, c.name]));
  return (
    <>
      <PageHead
        trail={trails.check}
        title="Check a spend"
        lede="Before a shared fund moves, each signer reads the spend again with something other than the wallet that built it. This page reads a proposed spend against the contract it spends and the payments its resolution allows, and names every difference. It runs in your browser and sends nothing anywhere."
      />
      <section className="section">
        <div className="wrap">
          <Words
            words={[
              "descriptor",
              "terms",
              "PSBT",
              "sats",
              "change address",
              "timelock",
              "test network",
            ]}
          />
          <SpendCheck names={names} />
        </div>
      </section>
      <section className="section">
        <div className="wrap grid grid-2">
          <div className="prose">
            <h2>Why check</h2>
            <p>
              A coordinator that builds a spend holds no keys, so it cannot steal from the treasury;
              what it can do, if it is compromised, is show every signer a wrong address or a wrong
              spend. So each signer reads the addresses and amounts on their own device&apos;s
              screen, and the spend is read again by a second program. This page is one more
              reading, written on a different code library from the wallets the treasury plans to
              use, so one bug is unlikely to fool them all.
            </p>
            <p>
              It also shows what the register keeps for every spend, the spend dossier: the hash of
              the terms, the transaction&apos;s id, and who has signed, so anyone can later confirm
              that what was signed is what was resolved.{" "}
              <Link href="/treasury/treasury">The treasury</Link> and{" "}
              <Link href="/research/bitcoin-contracts">the research behind it</Link>.
            </p>
          </div>
          <div className="prose">
            <h2>What it does not do</h2>
            <ul>
              <li>
                It never signs and never broadcasts. A spend that differs from its terms is for the
                signers to refuse.
              </li>
              <li>
                It asks no server anything, so each coin&apos;s amount is as the spend states it. A
                spend that includes the whole transaction each coin came from lets the page check
                the amount against the coin&apos;s id; it says when one does not.
              </li>
              <li>
                It reads test networks only and refuses a private key or a mainnet key or address.
                The village&apos;s real descriptors stay off public pages and hosts, and its signers
                will check real spends with a copy run on the village&apos;s own infrastructure.
              </li>
              <li>
                It checks payments and the fee. Other conditions a resolution sets, such as how long
                a reserve spend must wait in the register, are for the people signing.
              </li>
              <li>
                A contract built in the <Link href="/treasury/lab">lab</Link> can make sample spends
                here, from a made-up coin, to see what a matching spend and a substituted one look
                like. A contract can also be{" "}
                <Link href="/treasury/watch">watched without its keys</Link>.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
