import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import styles from "@/components/Consent.module.css";
import { Chain, ProposalText, RoundCounts, SpendList } from "@/components/ConsentParts";
import { Crumbs } from "@/components/Crumbs";
import { ActionForm } from "@/components/portal/ActionForm";
import {
  KIND_LABEL,
  LIMITS,
  mayFollow,
  OUTCOME_LABEL,
  outcomeWords,
  RESPONSE_LABEL,
  ROLL_STAGES,
  roundState,
  ruleWords,
  SHARE,
  voteOpen,
} from "@/lib/consent";
import { trails } from "@/lib/crumbs";
import { ATTESTATION, NETWORK_LABEL, NETWORKS } from "@/lib/spends";
import { termsHash } from "@/lib/terms";
import { checkLink } from "@/lib/terms-link";
import { requireViewer } from "@/server/auth/viewer";
import {
  chainAround,
  circleView,
  closeDueConsent,
  consentRound,
  myAnswer,
  onRoll,
  openerName,
  standing,
  tallyOf,
} from "@/server/consent";
import { getMember } from "@/server/members";
import { sendNoticesQuietly } from "@/server/notices";
import { spendsOf } from "@/server/spends";
import { answerAction, recordSpendAction, withdrawAction } from "../actions";

export const dynamic = "force-dynamic";

const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

const number = async (params: Promise<{ id: string }>) => {
  const n = Number((await params).id);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const n = await number(params);
  return { title: n ? `Proposal ${n}` : "Proposal" };
}

export default async function Proposal({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireViewer();
  const n = await number(params);
  if (!n) notFound();
  await closeDueConsent("request");
  after(sendNoticesQuietly);
  const r = await consentRound(n);
  if (!r) notFound();
  const [member, counts, mine, roll, chain, opener] = await Promise.all([
    getMember(viewer.memberId),
    standing(r.id),
    myAnswer(viewer.memberId, r.id),
    onRoll(viewer.memberId, r.id),
    chainAround(r.id),
    openerName(r.opened_by),
  ]);
  const state = roundState(r, new Date());
  const t = tallyOf(r);
  // The circle sees who answered how, as a meeting would; never in a vote, which is secret.
  const sees = r.kind !== "vote" && (roll || viewer.admin);
  const circle = sees ? await circleView(r.id) : null;
  const proposer = r.opened_by === viewer.memberId;
  const mayPropose = viewer.admin || (ROLL_STAGES as readonly string[]).includes(member.stage);
  const upTo = chain.filter((c) => c.id <= r.id);
  const revisable =
    state === "closed" &&
    !r.followed_by &&
    mayPropose &&
    mayFollow(r.kind === "vote" ? "decision" : r.kind, upTo).ok;
  const votable = state === "closed" && !r.followed_by && mayPropose && voteOpen(upTo);
  // Spend terms name addresses: the founding circle sees them, whoever was on the roll, and the
  // founder. Everyone else, as the public, sees only their hash.
  const seesTerms = roll || mayPropose;
  const resolution = r.terms !== null && r.outcome === "adopted";
  const spends = resolution ? await spendsOf(r.id) : [];

  return (
    <>
      <header>
        <Crumbs trail={trails.memberDecision(r.id)} />
        <p className="label">
          {KIND_LABEL[r.kind]}, proposal {r.id}
        </p>
        <h1>{r.title}</h1>
        <p className="lede" data-state={state}>
          {state === "open"
            ? `Open until ${when.format(r.closes_at)} UTC. You can change your answer until then.`
            : state === "due"
              ? "Closed, and being counted."
              : r.outcome === "withdrawn"
                ? `Withdrawn by ${r.result && "withdrawn_by" in r.result && r.result.withdrawn_by === "founder" ? "the founder" : "its proposer"} on ${r.closed_at ? when.format(r.closed_at) : ""} UTC.`
                : `Closed on ${r.closed_at ? when.format(r.closed_at) : ""} UTC. ${r.outcome ? OUTCOME_LABEL[r.outcome] : ""}.`}
        </p>
      </header>

      <section className="stack" aria-labelledby="text">
        <h2 id="text">The proposal</h2>
        <ProposalText text={r.body} />
        <h3 style={{ marginBottom: 0 }}>Why</h3>
        <ProposalText text={r.reasons} />
        <p className="muted" style={{ marginBottom: 0 }}>
          {sees && opener ? `Brought by ${opener}. ` : ""}
          Its fingerprint on the ledger, SHA-256 of its words and kind
          {r.terms ? ", with its spend terms' hash" : ""}:{" "}
          <span className="mono-break" data-proposal-sha256={r.proposal_sha256}>
            {r.proposal_sha256}
          </span>
          .
        </p>
        <Chain rounds={chain} here={r.id} href={(id) => `/members/decisions/${id}`} />
      </section>

      {r.terms ? (
        <section className="stack" aria-labelledby="terms" data-terms-sha256={termsHash(r.terms)}>
          <h2 id="terms">The spend it allows</h2>
          {seesTerms ? (
            <>
              <pre className={styles.terms} data-terms="">
                {r.terms}
              </pre>
              <p className="muted" style={{ marginBottom: 0 }}>
                SHA-256 of these terms, which the public record names and the spend checker shows:{" "}
                <span className="mono-break">{termsHash(r.terms)}</span>.
              </p>
              <p style={{ marginBottom: 0 }}>
                {r.outcome === "adopted" ? (
                  <>
                    Before signing a spend under it,{" "}
                    <a href={checkLink(r.id, r.terms)} data-check-terms="">
                      check the spend against these terms
                    </a>
                    . The link carries them in its fragment, which your browser sends to no server.
                  </>
                ) : r.closed_at ? (
                  "It was not adopted, so no spend may rely on these terms."
                ) : (
                  "Once adopted, a signer checks any spend under it against these terms before signing."
                )}
              </p>
            </>
          ) : (
            <p style={{ marginBottom: 0 }}>
              It carries spend terms for the treasury, shown to the founding circle. Their SHA-256
              is <span className="mono-break">{termsHash(r.terms)}</span>.
            </p>
          )}
        </section>
      ) : null}

      <section className="panel stack" aria-labelledby="count">
        <h2 id="count">{t ? "What the circle decided" : "Where it stands"}</h2>
        {t ? (
          <p style={{ marginBottom: 0 }} data-outcome={t.outcome}>
            {outcomeWords(r, t)}
          </p>
        ) : null}
        {r.outcome !== "withdrawn" ? (
          <RoundCounts
            kind={r.kind}
            open={!t}
            roll={t?.roll ?? counts.roll}
            answered={t?.answered ?? counts.answered}
            consents={t?.consents ?? counts.consents}
            objections={t?.objections ?? counts.objections}
            yes={t?.yes}
            no={t?.no}
          />
        ) : null}
        <p className="muted" style={{ marginBottom: 0 }}>
          {ruleWords(r, t?.roll ?? counts.roll)}
        </p>
        {state === "closed" ? (
          <p style={{ marginBottom: 0 }}>
            The public record:{" "}
            <Link href={`/ledger/decisions/${r.id}`}>proposal {r.id} in the Register</Link>.
          </p>
        ) : null}
      </section>

      {resolution ? (
        <section className="stack" aria-labelledby="spends">
          <h2 id="spends">Spends under it</h2>
          <p className="muted" style={{ marginBottom: 0 }}>
            The spend dossier: each spend that carries out this resolution, with its transaction,
            who signed it by key fingerprint and the PSBT they signed, so the circle can later
            confirm that what was signed is what was resolved. The public record gives only how many
            and when: a public link to the transaction would mark the treasury&apos;s coins.
          </p>
          {seesTerms ? (
            <SpendList spends={spends} />
          ) : (
            <p style={{ marginBottom: 0 }} data-spends={spends.length}>
              {spends.length
                ? `${spends.length === 1 ? "One spend is" : `${spends.length} spends are`} recorded under it.`
                : "No spend is recorded under it yet."}{" "}
              Its transaction and signers are shown to the founding circle, like its terms.
            </p>
          )}
          {mayPropose ? (
            <div className="panel stack" id="record-spend">
              <h3 style={{ marginBottom: 0 }}>Record a spend under it</h3>
              <p className="muted" style={{ marginBottom: 0 }}>
                Once every signer has signed, and before the PSBT is finalized, which drops who
                signed. The register reads its payments and fee against the terms and checks every
                signature; that its other outputs are the treasury&apos;s change is what the signers
                confirmed in the spend checker, with the contract this site never holds.
              </p>
              <ActionForm action={recordSpendAction} submit="Record the spend" busy="Recording…">
                <input type="hidden" name="round" value={r.id} />
                <label className="field">
                  <span>The test network it is on</span>
                  <select name="network" defaultValue="signet">
                    {NETWORKS.map((n) => (
                      <option key={n} value={n}>
                        {NETWORK_LABEL[n]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>The signed PSBT, in base64 or hex</span>
                  <textarea
                    name="psbt"
                    rows={4}
                    spellCheck={false}
                    autoComplete="off"
                    className="watch-descriptor"
                  />
                </label>
                <label className="field">
                  <span>Or its file</span>
                  <input type="file" name="file" accept=".psbt,.txt,application/octet-stream" />
                </label>
                <label className="check">
                  <input type="checkbox" name="attest" />
                  <span>{ATTESTATION}</span>
                </label>
              </ActionForm>
            </div>
          ) : null}
        </section>
      ) : null}

      <section
        className="panel stack"
        aria-labelledby="yours"
        data-my-answer={mine?.response ?? ""}
      >
        <h2 id="yours">Your answer</h2>
        {mine ? (
          <p style={{ marginBottom: 0 }}>
            {RESPONSE_LABEL[mine.response]}, {when.format(mine.changed_at)} UTC
            {mine.changes
              ? `, changed ${mine.changes} ${mine.changes === 1 ? "time" : "times"}`
              : ""}
            . Its <Link href={`/members/receipts/${mine.ledger_seq}`}>receipt</Link> is with your{" "}
            <Link href="/members/receipts">others</Link>.
          </p>
        ) : null}
        {mine?.reason ? <p className={styles.reason}>{mine.reason}</p> : null}
        {!roll ? (
          <p style={{ marginBottom: 0 }} data-standing="">
            You are not on this proposal&apos;s roll: it is every member at founding or resident
            when it opened.
          </p>
        ) : state === "open" ? (
          <ActionForm
            action={answerAction}
            submit={mine ? "Change my answer" : "Answer"}
            busy="Recording…"
          >
            <input type="hidden" name="round" value={r.id} />
            <fieldset className="field">
              <legend>{r.kind === "vote" ? "Your vote" : "Do you consent?"}</legend>
              {(r.kind === "vote"
                ? ([
                    ["yes", "Yes, adopt it"],
                    ["no", "No"],
                  ] as const)
                : ([
                    ["consent", "I consent: I have no reasoned objection"],
                    ["object", "I object: it would harm the village's purpose"],
                  ] as const)
              ).map(([value, label]) => (
                <label key={value} className="check">
                  <input
                    type="radio"
                    name="response"
                    value={value}
                    required
                    defaultChecked={mine?.response === value}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
            {r.kind !== "vote" ? (
              <label className="field">
                <span>If you object: how it would harm the village&apos;s purpose</span>
                <textarea
                  name="reason"
                  rows={4}
                  maxLength={LIMITS.objection.max}
                  defaultValue={mine?.reason ?? ""}
                />
                <span className="hint">
                  The circle sees your objection with your name, so a revised proposal can answer
                  it. The Register never names you.
                </span>
              </label>
            ) : (
              <p className="muted" style={{ marginBottom: 0 }}>
                The vote is secret: the portal shows how you voted to no one but you, and the count
                only once the vote closes. It is still kept in the village&apos;s database, which
                those who run it could read: the software keeps it private, not cryptography.
              </p>
            )}
          </ActionForm>
        ) : !mine ? (
          <p style={{ marginBottom: 0 }}>You did not answer.</p>
        ) : null}
      </section>

      {circle ? (
        <section className="stack" aria-labelledby="circle" data-circle="">
          <h2 id="circle">The circle&apos;s answers</h2>
          <p className="muted" style={{ marginBottom: 0 }}>
            Shown to the members on this proposal&apos;s roll and to the founder, as a meeting would
            see them.
          </p>
          {circle.answers.length ? (
            <ul className={styles.answers}>
              {circle.answers.map((a) => (
                <li key={a.name + a.changed_at.toISOString()} data-answer={a.response}>
                  <span>
                    <strong>{a.name}</strong>: {RESPONSE_LABEL[a.response].toLowerCase()}
                  </span>
                  {a.reason ? <p className={styles.reason}>{a.reason}</p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ marginBottom: 0 }}>No one has answered yet.</p>
          )}
          {circle.waiting.length ? (
            <p className="muted" style={{ marginBottom: 0 }} data-waiting={circle.waiting.length}>
              {state === "open" ? "Not answered yet" : "Did not answer"}:{" "}
              {circle.waiting.join(", ")}.
            </p>
          ) : null}
        </section>
      ) : null}

      {state === "open" && (proposer || viewer.admin) ? (
        <section className="panel stack" aria-labelledby="withdraw">
          <h2 id="withdraw">Withdraw it</h2>
          <p className="muted" style={{ marginBottom: 0 }}>
            A withdrawn proposal closes with no count. Withdraw it to answer an objection with a
            revised proposal before the round ends.
          </p>
          <ActionForm
            action={withdrawAction}
            submit="Withdraw the proposal"
            busy="Withdrawing…"
            quiet
          >
            <input type="hidden" name="round" value={r.id} />
            <label className="check">
              <input type="checkbox" name="confirm" required />
              <span>I am withdrawing proposal {r.id}.</span>
            </label>
          </ActionForm>
        </section>
      ) : null}

      {revisable || votable ? (
        <section className="panel stack" aria-labelledby="next">
          <h2 id="next">What can follow</h2>
          <ul style={{ marginBottom: 0, paddingLeft: "1.2rem" }}>
            {revisable ? (
              <li>
                <Link href={`/members/decisions?follows=${r.id}#propose`}>
                  Bring a revised proposal
                </Link>{" "}
                that answers {r.outcome === "objected" ? "the objections" : "why it did not pass"}.
              </li>
            ) : null}
            {votable ? (
              <li>
                <Link href={`/members/decisions?follows=${r.id}&kind=vote#propose`}>
                  Put it to a vote of {SHARE.vote} percent
                </Link>
                : two rounds on it ended in objections (charter section 4.3).
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}
    </>
  );
}
