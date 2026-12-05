import type { Metadata } from "next";
import Link from "next/link";
import styles from "@/components/Consent.module.css";
import { PageHead } from "@/components/PageHead";
import { KIND_LABEL, OUTCOME_LABEL } from "@/lib/consent";
import { trails } from "@/lib/crumbs";
import { type ConsentRound, closeDueConsent, consentRounds } from "@/server/consent";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Decisions of the circle",
  description:
    "Every proposal the founding circle answered by consent, with its reasons, its count and what came of it, written in the Register without names.",
};

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

/** The closed rounds, newest first, or null when the database cannot be read. */
async function closedRounds(): Promise<{ closed: ConsentRound[]; open: number } | null> {
  try {
    await closeDueConsent("request");
    const all = await consentRounds();
    return { closed: all.filter((r) => r.closed_at), open: all.filter((r) => !r.closed_at).length };
  } catch (e) {
    console.error("consent: the decisions could not be read", e instanceof Error ? e.message : e);
    return null;
  }
}

export default async function DecisionsPage() {
  const rounds = await closedRounds();
  return (
    <>
      <PageHead
        trail={trails.decisions}
        title="Decisions of the circle"
        lede={
          <>
            The founding circle decides by consent, as the <Link href="/charter">charter</Link>{" "}
            says, and writes every decision in the Register with its reasons. Each proposal below is
            shown as it was put, with its count and what came of it, once it closes. Who proposed it
            and who answered how stay in the portal.
          </>
        }
      />
      <section className="section">
        <div className="wrap stack stack-5">
          {rounds === null ? (
            <p className="prose">The decisions cannot be read right now. Try again shortly.</p>
          ) : rounds.closed.length ? (
            <ul className={styles.list} data-decisions={rounds.closed.length}>
              {rounds.closed.map((r) => (
                <li key={r.id} className={styles.item}>
                  <h2 style={{ marginBottom: 0, fontSize: "1.15rem" }}>
                    <Link href={`/ledger/decisions/${r.id}`}>
                      Proposal {r.id}: {r.title}
                    </Link>
                  </h2>
                  <p className={styles.meta} data-outcome={r.outcome ?? ""}>
                    {KIND_LABEL[r.kind]}. {r.outcome ? OUTCOME_LABEL[r.outcome] : ""}
                    {r.closed_at ? `, ${day.format(r.closed_at)}` : ""}.
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="prose">No proposal has closed yet.</p>
          )}
          {rounds?.open ? (
            <p className="prose muted" data-open={rounds.open}>
              {rounds.open === 1 ? "One proposal is" : `${rounds.open} proposals are`} open in the
              portal; each appears here when it closes.
            </p>
          ) : null}
          <div className="prose">
            <p>
              The <Link href="/ledger">public ledger</Link> holds each proposal&apos;s fingerprint
              when it opens, a fingerprint of every answer, and its count when it closes, so the
              words and the numbers here can be checked against what was recorded at the time.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
