import type { Metadata } from "next";
import Link from "next/link";
import { ContractLab, type LabSpec } from "@/components/ContractLab";
import { PageHead } from "@/components/PageHead";
import { contractTests, labContracts } from "@/lib/agreements";

export const metadata: Metadata = {
  title: "Try the contracts",
  description:
    "Build each village contract with throwaway keys on a Bitcoin test network, fund it with test coins, and spend it by every path its policy allows, timelocks and all.",
};

const num = (n: number) => n.toLocaleString("en-US");

export default function LabPage() {
  const specs: LabSpec[] = labContracts().map((c) => ({
    id: c.id,
    name: c.name,
    purpose: c.purpose,
    miniscript: c.onchain.miniscript as string,
    paths: c.onchain.paths ?? [],
  }));
  const t = contractTests();
  const contracts = Object.keys(t.byContract).length;
  return (
    <>
      <PageHead
        eyebrow="Treasury"
        title="Try the contracts"
        lede="Each village contract, built with throwaway keys on a Bitcoin test network. Fund it with test coins, then spend it by every path its policy allows, and watch the network refuse a path until its timelock opens."
      />
      <section className="section">
        <div className="wrap">
          <ContractLab contracts={specs} />
        </div>
      </section>
      <section className="section">
        <div className="wrap grid grid-2">
          <div className="prose">
            <h2>Every path, on a real node</h2>
            <p>
              Every way to spend every contract has also been run on a private Bitcoin Core node (
              {t.node.replace("Satoshi:", "version ")}): {num(t.paths)} paths across {contracts}{" "}
              contracts. Each of the {t.timelocked} paths with a timelock was refused while its lock
              was closed ({t.refused_relative} waiting on the coin's age, {t.refused_absolute} on a
              block height) and accepted once it opened. Every other path was accepted at once. Last
              run {t.tested}.
            </p>
            <p>
              The test is{" "}
              <a href="https://github.com/Xaxis/asylon/blob/main/tools/contracts/regtest.ts">
                tools/contracts/regtest.ts
              </a>
              . Anyone with a Bitcoin Core binary can run it.
            </p>
          </div>
          <div className="prose">
            <h2>What it does not show</h2>
            <ul>
              <li>
                The real timelocks are months or years long; here they are a few blocks, in the same
                order. A refund dated by the calendar is tested as a block height.
              </li>
              <li>
                The keys are software keys in a browser. The village's real keys live on signing
                devices from different makers, which this page does not test.
              </li>
              <li>Only the SegWit form of each policy is built here, not the Taproot form.</li>
              <li>
                Bitcoin enforces who can move the coins and when. Who is owed them, and why, is
                still the agreement's job: <Link href="/treasury">how the two fit together</Link>.
              </li>
              <li>
                This is not a wallet. Never use these keys or addresses for real bitcoin. Your
                browser asks the test network's public explorer for blocks and coins directly;
                Asylon sees none of it.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
