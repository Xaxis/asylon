import type { Metadata } from "next";
import Link from "next/link";
import { DocReader } from "@/components/DocReader";
import { PageHead } from "@/components/PageHead";
import { TableScroll } from "@/components/TableScroll";
import {
  contracts,
  entities,
  type PublicDoc,
  registerDoc,
  registerDocs,
  registerVersions,
} from "@/lib/agreements";
import { moneyPath } from "@/lib/money";
import { pathway } from "@/lib/pathway-data";
import { repoLink } from "@/lib/site";
import { STAGES } from "@/lib/stages";
import { inSentence } from "@/lib/text";

export const metadata: Metadata = {
  title: "Charter",
  description:
    "Who owns the land, who decides, and how anyone leaves: the structure of the village and the current draft of its charter.",
};

const LAYERS = [
  {
    name: "The landholder",
    does: "Holds the land for the village for good, so that no member, creditor or buyer can break it up: its rules bar a sale without a supermajority. That makes the land hard to take, not impossible: a debt secured on it, unpaid tax or a court's order can still force a sale. In Uruguay, the first choice, it is an agrarian co-operative of the members, which owns and farms the land; in New Zealand, a co-operative company; in the United States, a land trust whose board is split three ways, so no one faction controls it.",
    link: "In Uruguay the charter, written into both co-operatives' statutes; in New Zealand one company holds both; in the United States one ground lease, 99 years, renewing",
  },
  {
    name: "The village cooperative",
    does: "Runs the village: homes, work, money and decisions. One member, one vote, and a share that is bought back at a fair price when someone leaves. In Uruguay a housing co-operative of users builds and holds the homes once part of the land may carry them; in New Zealand the co-operative company that holds the land holds the homes too; in the United States the cooperative owns them on its lease.",
    link: "A secure right to each home: a notarised right of use in Uruguay, a licence tied to the household's share in New Zealand, an occupancy agreement in the United States",
  },
  {
    name: "The members",
    does: "Live there, work there, and decide together. Each signs the charter and the agreements that apply to them. The board they elect admits new members, and anyone it refuses may appeal to them all.",
    link: null,
  },
];

const stageName = (id: string) => (STAGES.find((x) => x.id === id)?.label ?? id).toLowerCase();

/**
 * When a household meets each document, read from the step that asks for its signature, the money
 * step it governs, or the contract it gives terms to, so the cards cannot drift from the path.
 * `order` puts the cards in the order a household meets them.
 */
function whenSigned(d: PublicDoc): { order: number; text: string } | null {
  const stages = pathway().stages;
  const at = stages.findIndex((st) =>
    st.quests.some((q) => q.evidence.kind === "signed" && q.evidence.doc === d.id),
  );
  const step = stages[at];
  if (step) return { order: at, text: `Signed to become a ${stageName(step.next)}.` };
  const steps = moneyPath().steps;
  const m = steps.findIndex((x) => x.agreement === d.id);
  const money = steps[m];
  if (money)
    return {
      order: 100 + m,
      text: `Signed in Phase ${money.phase}, before the money step "${money.title}".`,
    };
  const c = contracts().find((x) => x.agreement === d.id);
  if (c)
    return {
      order: 200,
      text: `Signed in Phase ${c.phase}, for ${inSentence(c.short)}: bitcoin, unlike the pledge in the portal, which moves no money.`,
    };
  if (d.kind === "privacy")
    return { order: 300, text: "Read, not signed: what the site keeps about you, and why." };
  return null;
}

export default function CharterPage() {
  const charter = registerDoc("charter");
  const earlier = charter ? registerVersions("charter").filter((v) => v < charter.version) : [];
  const others = registerDocs()
    .filter((d) => d.id !== "charter")
    .map((d) => ({ ...d, when: whenSigned(d) }))
    .sort((a, b) => (a.when?.order ?? 400) - (b.when?.order ?? 400));
  const forms = entities();
  return (
    <>
      <PageHead
        eyebrow="Charter"
        title="Who owns the land, who decides, and how anyone leaves"
        lede="Three layers, each with one job, and a charter all of them answer to. It is a draft for discussion: it binds no one until a cooperative adopts it, after a lawyer in the place where the land lies has reviewed it."
        contents={[
          { id: "structure", label: "The structure" },
          charter && { id: "text", label: `The charter, draft ${charter.version}` },
          { id: "forms", label: "Why these forms" },
          { id: "others", label: "The other documents" },
        ]}
      />
      <section className="section" aria-labelledby="structure">
        <div className="wrap structure-grid">
          <div className="prose">
            <h2 id="structure">The structure</h2>
            <p>
              The land, the running of the village and the people each sit in a layer of their own,
              with a written agreement between each layer and the next. Each layer takes a form the
              law where the land lies allows, so the forms differ by country, the first choice
              first.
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
            <p className="muted narrow">{charter.summary}</p>
            {earlier.length ? (
              <p className="muted narrow">
                Members sign each draft in the portal once the founder has entered it in the
                Register; until then the portal offers the draft before it. A signature on any draft
                still counts on the path to join, and anyone who signed an earlier draft is invited
                to sign the newest. Earlier drafts, kept as they were signed:{" "}
                {earlier.map((v, i) => (
                  <span key={v}>
                    {i ? ", " : ""}
                    <a href={repoLink(`agreements/charter/v${v}.md`)}>draft {v}</a>
                  </span>
                ))}
                .
              </p>
            ) : null}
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
              buyer to take it over. The table weighs them country by country, Uruguay's first, then
              New Zealand's, then those of the United States. The full reasoning is in the{" "}
              <Link href="/research/legal-backups">legal research for Uruguay and New Zealand</Link>{" "}
              and the <Link href="/research/legal-governance">legal and governance research</Link>{" "}
              for the United States.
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
                    <td data-label="Where">{f.jurisdictions.join("; ")}</td>
                    <td data-label="Verdict">{f.verdict}</td>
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
                {d.when ? (
                  <p className="card-when" data-when-signed="">
                    {d.when.text}
                  </p>
                ) : null}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
