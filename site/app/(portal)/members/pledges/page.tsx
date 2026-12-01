import type { Metadata } from "next";
import { ActionForm } from "@/components/portal/ActionForm";
import { TableScroll } from "@/components/TableScroll";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { formatAmount, MIN_PLEDGERS, pledgeTotals } from "@/server/pledges";
import { addPledge, withdrawPledge } from "./actions";

export const metadata: Metadata = { title: "Pledges" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const KIND = { capital: "Capital", dues: "Dues", labor: "Work" } as const;

export default async function Pledges() {
  const viewer = await requireViewer();
  const [mine, totals] = await Promise.all([
    pg()<
      {
        id: string;
        kind: keyof typeof KIND;
        amount: number;
        unit: string;
        condition: string;
        status: string;
        created_at: Date;
        withdrawn_at: Date | null;
      }[]
    >`
      select id, kind, amount, unit, condition, status, created_at, withdrawn_at from asylon.pledges
       where member_id = ${viewer.memberId} order by status, created_at desc`,
    pledgeTotals(),
  ]);
  return (
    <>
      <header>
        <p className="label">Pledges</p>
        <h1>What you might commit</h1>
        <p className="lede">
          A pledge is an honest indication, recorded and anchored so it can&apos;t be quietly
          inflated later. It binds no one and moves no money. Real commitments come later, into
          escrow you hold a key to, under a written agreement with a legal entity.
        </p>
        <p>
          A pledge here is not an offer to buy a membership, and no one will ask you for money until
          a securities lawyer has approved how it is taken.
        </p>
      </header>

      <section className="panel" aria-labelledby="how">
        <h2 id="how">How commitment will work</h2>
        <ol className="steps" style={{ marginTop: "1rem" }}>
          <li>
            <span className="mark">1</span>
            <p>
              <strong>Now: pledges.</strong> Indications like these show whether there is enough
              will, skill and capital to found a village.
            </p>
          </li>
          <li>
            <span className="mark">2</span>
            <p>
              <strong>Founding: an assurance contract.</strong> Founders commit together or not at
              all. Each places funds in a 2-of-3 multisig escrow (the member, the cooperative, an
              independent agent) with a timelocked refund to the member if the land purchase
              doesn&apos;t close by a fixed date.
            </p>
          </li>
          <li>
            <span className="mark">3</span>
            <p>
              <strong>Village: shares and dues.</strong> A membership share in the cooperative,
              valued in dollars on the day it is paid, and a formula buyout if you leave. The
              reserve sits in a multisig held by elected stewards.
            </p>
          </li>
        </ol>
      </section>

      <ActionForm
        action={addPledge}
        submit="Record pledge"
        busy="Recording…"
        className="panel stack"
      >
        <h2>New pledge</h2>
        <div className="fields">
          <label className="field">
            <span>What</span>
            <select name="what" defaultValue="capital_usd">
              <option value="capital_usd">Capital toward a home and share (US dollars)</option>
              <option value="capital_btc">Capital toward a home and share (bitcoin)</option>
              <option value="dues">Monthly dues once the village runs (US dollars a month)</option>
              <option value="labor">Work before the village exists (hours a month)</option>
            </select>
          </label>
          <label className="field">
            <span>Amount</span>
            <input name="amount" type="number" inputMode="decimal" min="0" step="any" required />
          </label>
        </div>
        <label className="field">
          <span>Conditions (optional)</span>
          <textarea
            name="condition"
            rows={2}
            maxLength={1000}
            placeholder="If at least 20 households commit, and the site is within a day's drive of family."
          />
        </label>
      </ActionForm>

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
                    <td>{KIND[p.kind]}</td>
                    <td className="num">{formatAmount(p.amount, p.unit)}</td>
                    <td>{p.condition || <span className="muted">None</span>}</td>
                    <td>{fmt.format(p.created_at)}</td>
                    <td>
                      {p.status === "active" ? (
                        <ActionForm
                          action={withdrawPledge}
                          submit="Withdraw"
                          busy="…"
                          quiet
                          className="inline-form"
                        >
                          <input type="hidden" name="id" value={p.id} />
                        </ActionForm>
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
