import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chain, ProposalText, RoundCounts } from "@/components/ConsentParts";
import { PageHead } from "@/components/PageHead";
import { KIND_LABEL, outcomeWords, roundState, ruleWords } from "@/lib/consent";
import { trails } from "@/lib/crumbs";
import { termsHash } from "@/lib/terms";
import { chainAround, closeDueConsent, consentRound, tallyOf } from "@/server/consent";
import { spendsOf } from "@/server/spends";

export const dynamic = "force-dynamic";

const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

const number = async (params: Promise<{ id: string }>) => {
  const { id } = await params;
  return /^[1-9]\d{0,6}$/.test(id) ? Number(id) : null;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const n = await number(params);
  return n
    ? {
        title: `Proposal ${n}, decisions of the circle`,
        description: `Proposal ${n} to the founding circle: its words, its reasons, its count and what came of it.`,
      }
    : {};
}

export default async function DecisionPage({ params }: { params: Promise<{ id: string }> }) {
  const n = await number(params);
  if (!n) notFound();
  await closeDueConsent("request");
  const r = await consentRound(n);
  if (!r) notFound();
  const state = roundState(r, new Date());
  if (state !== "closed")
    return (
      <>
        <PageHead trail={trails.decision(n)} title={`Proposal ${n}`} />
        <section className="section">
          <div className="wrap prose" data-state={state}>
            <p>
              Proposal {n} is open in the portal until {when.format(r.closes_at)} UTC. Its words,
              its count and what came of it appear here when it closes.
            </p>
          </div>
        </section>
      </>
    );
  const t = tallyOf(r);
  const chain = (await chainAround(r.id)).filter((c) => c.outcome !== null);
  const spends = r.terms && r.outcome === "adopted" ? await spendsOf(r.id) : [];
  return (
    <>
      <PageHead
        trail={trails.decision(n)}
        title={r.title}
        lede={`${KIND_LABEL[r.kind]}, proposal ${n}. Open from ${when.format(r.opens_at)} UTC; ${r.outcome === "withdrawn" ? "withdrawn" : "closed"} ${r.closed_at ? when.format(r.closed_at) : ""} UTC.`}
      />
      <section className="section">
        <div className="wrap stack stack-5">
          <div className="stack" data-outcome={r.outcome ?? ""}>
            <h2 style={{ marginBottom: 0 }}>What came of it</h2>
            <p className="prose" style={{ marginBottom: 0 }}>
              {t
                ? outcomeWords(r, t)
                : "Withdrawn before it closed, so nothing was counted. A revised proposal may follow it."}
            </p>
            {t ? (
              <>
                <RoundCounts
                  kind={r.kind}
                  open={false}
                  roll={t.roll}
                  answered={t.answered}
                  consents={t.consents}
                  objections={t.objections}
                  yes={t.yes}
                  no={t.no}
                />
                <p className="muted" style={{ marginBottom: 0 }}>
                  {ruleWords(r, t.roll)}
                </p>
              </>
            ) : null}
          </div>
          <div className="stack">
            <h2 style={{ marginBottom: 0 }}>The proposal</h2>
            <ProposalText text={r.body} />
          </div>
          <div className="stack">
            <h2 style={{ marginBottom: 0 }}>Its reasons</h2>
            <ProposalText text={r.reasons} />
          </div>
          {r.terms ? (
            <div className="stack" data-terms-sha256={termsHash(r.terms)}>
              <h2 style={{ marginBottom: 0 }}>The spend it allows</h2>
              <p className="prose" style={{ marginBottom: 0 }}>
                {r.outcome === "adopted" ? "It allows" : "It would have allowed"} a spend of the
                treasury. Its terms, the payments and the most it may pay in fees, name addresses,
                so they are kept in the portal for the founding circle; their SHA-256 is{" "}
                <span className="mono-break">{termsHash(r.terms)}</span>. Before signing a spend
                under it, each signer reads the spend against them in the{" "}
                <Link href="/treasury/check">spend checker</Link>, which shows the same hash.
              </p>
            </div>
          ) : null}
          {r.terms && r.outcome === "adopted" ? (
            <div className="stack" data-spends={spends.length}>
              <h2 style={{ marginBottom: 0 }}>Spends under it</h2>
              <p className="prose" style={{ marginBottom: 0 }}>
                {spends.length
                  ? `${spends.length === 1 ? "One spend is" : `${spends.length} spends are`} recorded under it, the latest on ${when.format(spends.at(-1)?.recorded_at ?? new Date())} UTC, each as a salted fingerprint on the public ledger.`
                  : "No spend is recorded under it yet."}{" "}
                Each spend&apos;s transaction, who signed it and the PSBT they signed are kept for
                the founding circle, who check them against the terms: a public link from this
                decision to its transaction would mark the treasury&apos;s coins, and so its
                balance, for anyone to watch.
              </p>
            </div>
          ) : null}
          {chain.length > 1 ? (
            <div className="stack">
              <h2 style={{ marginBottom: 0 }}>The rounds on it</h2>
              <Chain rounds={chain} here={r.id} href={(id) => `/ledger/decisions/${id}`} />
            </div>
          ) : null}
          <div className="prose">
            <p>
              The ledger recorded this proposal&apos;s fingerprint when it opened: SHA-256 of the
              canonical JSON of its words, its reasons, its kind, its number, the proposal it
              follows{r.terms ? " and its spend terms' hash" : ""},{" "}
              <span className="mono-break" data-proposal-sha256={r.proposal_sha256}>
                {r.proposal_sha256}
              </span>
              . Each member who answered holds a receipt for their answer, and the{" "}
              <Link href="/ledger">public ledger</Link> holds every receipt&apos;s leaf. Who
              proposed it and who answered how are not published.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
