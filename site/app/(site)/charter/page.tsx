import type { Metadata } from "next";
import Link from "next/link";
import { DocReader } from "@/components/DocReader";
import { PageHead } from "@/components/PageHead";
import { TableScroll } from "@/components/TableScroll";
import { entities, registerDoc, registerDocs } from "@/lib/agreements";

export const metadata: Metadata = {
  title: "Charter",
  description:
    "Who owns the land, who decides, and how anyone leaves: the structure of the village and the first draft of its charter.",
};

const LAYERS = [
  {
    name: "The land trust",
    does: "Holds the land for the village. A nonprofit whose board is split three ways, so no one faction controls it, and whose rules bar a sale without a supermajority of members and trustees. That makes the land hard to take, not impossible: a debt secured on it, unpaid property tax or a court's order can still force a sale.",
    link: "One ground lease, 99 years, renewing",
  },
  {
    name: "The village cooperative",
    does: "Runs the village: homes, work, money and decisions. One member, one vote, and a share that is bought back at a fair price when someone leaves.",
    link: "An occupancy agreement for each household",
  },
  {
    name: "The members",
    does: "Live there, work there, and decide together. Each signs the charter and the agreements that apply to them.",
    link: null,
  },
];

export default function CharterPage() {
  const charter = registerDoc("charter");
  const others = registerDocs().filter((d) => d.id !== "charter");
  const forms = entities();
  return (
    <>
      <PageHead
        eyebrow="Charter"
        title="Who owns the land, who decides, and how anyone leaves"
        lede="Three layers, each with one job, and a charter all of them answer to. It is a first draft for discussion: it binds no one until a cooperative adopts it, after a lawyer in the place where the land lies has reviewed it."
      />
      <section className="section" aria-labelledby="structure">
        <div className="wrap structure-grid">
          <div className="prose">
            <h2 id="structure">The structure</h2>
            <p>
              The land, the running of the village and the people each sit in a layer of their own,
              with a written agreement between each layer and the next.
            </p>
            <p className="muted">
              Beside all three sits the Register: every agreement as a plain text whose fingerprint
              is sealed into a public, Bitcoin-anchored ledger, so anyone can prove what was agreed
              and when. Money moves through Bitcoin contracts that each agreement names. See the{" "}
              <Link href="/treasury">treasury</Link> and the{" "}
              <Link href="/ledger">public ledger</Link>.
            </p>
          </div>
          <ol className="layers">
            {LAYERS.map((l) => (
              <li key={l.name}>
                <div className="layer card">
                  <h3>{l.name}</h3>
                  <p>{l.does}</p>
                </div>
                {l.link ? (
                  <p className="layer-link">
                    <span aria-hidden="true">↓</span> {l.link}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {charter ? (
        <section className="section" aria-labelledby="text">
          <div className="wrap doc-title">
            <h2 id="text">The charter, draft {charter.version}</h2>
          </div>
          <DocReader doc={charter} />
        </section>
      ) : null}

      <section className="section" aria-labelledby="forms">
        <div className="wrap stack" style={{ "--stack": "1.25rem" } as React.CSSProperties}>
          <div className="prose">
            <h2 id="forms">Why these forms and not others</h2>
            <p>
              Every legal form that could hold the land or run the village was weighed against what
              the village needs: permanence, one member one vote, a fair way out, and no way for a
              buyer to take it over. The full reasoning is in the{" "}
              <Link href="/research/legal-governance">legal and governance research</Link>.
            </p>
          </div>
          <TableScroll>
            <table className="data forms-table">
              <thead>
                <tr>
                  <th scope="col">Form</th>
                  <th scope="col">Where</th>
                  <th scope="col">Verdict</th>
                </tr>
              </thead>
              <tbody>
                {forms.map((f) => (
                  <tr key={f.id}>
                    <th scope="row">{f.name}</th>
                    <td>{f.jurisdictions.join("; ")}</td>
                    <td>{f.verdict}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        </div>
      </section>

      <section className="section" aria-labelledby="others">
        <div className="wrap stack" style={{ "--stack": "1.25rem" } as React.CSSProperties}>
          <h2 id="others">The other documents</h2>
          <div className="grid grid-3">
            {others.map((d) => (
              <Link
                key={d.id}
                className="card"
                href={d.kind === "privacy" ? "/privacy" : `/charter/${d.id}`}
              >
                <h3>{d.title}</h3>
                <p className="muted">{d.summary}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
