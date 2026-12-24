import { randomBytes } from "node:crypto";
import type { Metadata } from "next";
import { MoneyPath } from "@/components/MoneyPath";
import { ActionForm } from "@/components/portal/ActionForm";
import { TableScroll } from "@/components/TableScroll";
import { formatAmount, PLEDGE_KIND_LABEL } from "@/lib/pledges";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { env } from "@/server/env";
import { MIN_PLEDGERS, pledgeTotals } from "@/server/pledges";
import { addPledge, withdrawPledge } from "./actions";
import { PledgeForm } from "./PledgeForm";

export const metadata: Metadata = { title: "Pledges" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export default async function Pledges() {
  const viewer = await requireViewer();
  const [mine, totals, keys] = await Promise.all([
    pg()<
      {
        id: string;
        kind: string;
        amount: number;
        unit: string;
        condition: string;
        status: string;
        created_at: Date;
        withdrawn_at: Date | null;
        key_address: string | null;
      }[]
    >`
      select id, kind, amount, unit, condition, status, created_at, withdrawn_at, key_address
        from asylon.pledges
       where member_id = ${viewer.memberId} order by status, created_at desc`,
    pledgeTotals(),
    pg()<{ address: string }[]>`
      select address from asylon.keys
       where member_id = ${viewer.memberId} and revoked_at is null order by verified_at`,
  ]);
  return (
    <>
      <header>
        <p className="label">Pledges</p>
        <h1>What you might commit</h1>
        <p className="lede">
          A pledge is an honest indication, recorded and anchored so it can&apos;t be quietly
          inflated later. It binds no one and moves no money, and you can withdraw it at any time.
          It is optional, and not a step on your path. It is not the escrow pledge further on, where
          a founding member pledges their share of the land under signed terms of its own.
        </p>
        <p>
          A pledge here is not an offer to buy a membership. No one will ask you for money until the
          founding circle has formed the cooperative and a securities lawyer has approved, in
          writing, how money is taken; any offer is then made only to members, in private.
        </p>
      </header>

      <section className="panel" aria-labelledby="how">
        <h2 id="how">Where a pledge could lead</h2>
        <p>
          If the village goes ahead, money moves only in this order. You join the cooperative; you
          pay your part of a small founding fund, which can be lost; you pledge your share of the
          land into an escrow of your own; at closing the body that will hold the land for good buys
          it (in Uruguay and New Zealand the co-operative itself, in the United States a land trust
          that leases it to the cooperative); then the first homes are built. The figures are one
          household&apos;s, from the capacity model.
        </p>
        <MoneyPath variant="summary" href="/join#money" />
      </section>

      <PledgeForm
        action={addPledge}
        keys={keys.map((k) => k.address)}
        origin={env().PUBLIC_ORIGIN}
        nonce={randomBytes(32).toString("hex")}
      />

      {mine.length ? (
        <section className="panel stack" aria-labelledby="yours">
          <h2 id="yours">Your pledges</h2>
          <TableScroll label="Pledges table">
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">Kind</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Conditions</th>
                  <th scope="col">Recorded</th>
                  <th scope="col">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {mine.map((p) => (
                  <tr key={p.id} className={p.status === "withdrawn" ? "is-withdrawn" : undefined}>
                    <td>{PLEDGE_KIND_LABEL[p.kind] ?? p.kind}</td>
                    <td className="num">{formatAmount(p.amount, p.unit)}</td>
                    <td>{p.condition || <span className="muted">None</span>}</td>
                    <td>
                      {fmt.format(p.created_at)}
                      {p.key_address ? (
                        <>
                          {" "}
                          <span
                            className="tag"
                            title={`Signed with your key ${p.key_address}`}
                            data-signed-with={p.key_address}
                          >
                            Signed
                          </span>
                        </>
                      ) : null}
                    </td>
                    <td>
                      {p.status === "active" ? (
                        <details>
                          <summary className="linkish">Withdraw</summary>
                          <ActionForm
                            action={withdrawPledge}
                            submit="Withdraw it"
                            busy="Withdrawing…"
                            quiet
                            className="stack revoke"
                          >
                            <input type="hidden" name="id" value={p.id} />
                            <label className="check">
                              <input type="checkbox" name="confirm" required />
                              <span>
                                Withdraw this pledge: the ledger keeps it, marked withdrawn
                              </span>
                            </label>
                          </ActionForm>
                        </details>
                      ) : (
                        <span className="tag">
                          Withdrawn {p.withdrawn_at ? fmt.format(p.withdrawn_at) : ""}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        </section>
      ) : null}

      <section className="panel" aria-labelledby="all">
        <h2 id="all">Everyone&apos;s pledges together</h2>
        {totals ? (
          <dl className="totals">
            <div>
              <dt>Members pledging</dt>
              <dd>{totals.pledgers}</dd>
            </div>
            <div>
              <dt>Capital</dt>
              <dd>
                {formatAmount(totals.usd, "USD")}
                {totals.btc > 0 ? ` and ${formatAmount(totals.btc, "BTC")}` : ""}
              </dd>
            </div>
            <div>
              <dt>Dues</dt>
              <dd>{formatAmount(totals.usd_month, "USD_month")}</dd>
            </div>
            <div>
              <dt>Work</dt>
              <dd>{formatAmount(totals.hours_month, "hours_month")}</dd>
            </div>
          </dl>
        ) : (
          <p className="muted" style={{ marginBottom: 0 }}>
            Totals appear once at least {MIN_PLEDGERS} members have pledged, so no one&apos;s pledge
            can be picked out.
          </p>
        )}
      </section>
    </>
  );
}
