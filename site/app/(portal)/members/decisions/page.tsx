import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import styles from "@/components/Consent.module.css";
import { ActionForm } from "@/components/portal/ActionForm";
import {
  KIND_LABEL,
  type Kind,
  LIMITS,
  mayFollow,
  OUTCOME_LABEL,
  ROLL_STAGES,
  SHARE,
  WINDOW_DAYS,
} from "@/lib/consent";
import { stageOf } from "@/lib/stages";
import { listText } from "@/lib/text";
import { requireViewer } from "@/server/auth/viewer";
import { chainAround, closeDueConsent, consentRound, consentRounds } from "@/server/consent";
import { getMember } from "@/server/members";
import { sendNoticesQuietly } from "@/server/notices";
import { openProposalAction } from "./actions";

export const metadata: Metadata = { title: "Decisions" };
export const dynamic = "force-dynamic";

const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function Decisions({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await requireViewer();
  await closeDueConsent("request");
  after(sendNoticesQuietly);
  const [member, all, q] = await Promise.all([
    getMember(viewer.memberId),
    consentRounds(),
    searchParams,
  ]);
  const roll = listText(
    ROLL_STAGES.map((s) => stageOf(s).label.toLowerCase()),
    "or",
  );
  const mayPropose = viewer.admin || (ROLL_STAGES as readonly string[]).includes(member.stage);
  const open = all.filter((r) => !r.closed_at);
  const closed = all.filter((r) => r.closed_at);

  // A revised proposal, or a vote, follows the round named in ?follows=, starting from its words.
  const followsId = Number(typeof q.follows === "string" ? q.follows : "");
  const base =
    Number.isSafeInteger(followsId) && followsId > 0 ? await consentRound(followsId) : null;
  const asVote = q.kind === "vote";
  let follow: { from: NonNullable<typeof base>; kind: Kind; refused: string | null } | null = null;
  if (base) {
    const kind: Kind = asVote ? "vote" : base.kind === "vote" ? "decision" : base.kind;
    const chain = (await chainAround(base.id)).filter((r) => r.id <= base.id);
    const may = mayFollow(kind, chain);
    follow = {
      from: base,
      kind,
      refused: may.ok
        ? base.followed_by
          ? `Proposal ${base.followed_by} follows it already.`
          : null
        : may.message,
    };
  }
  const kind = follow?.kind ?? "decision";

  return (
    <>
      <header>
        <p className="label">Decisions</p>
        <h1>Decisions by consent</h1>
        <p className="lede">
          The founding circle decides by consent, as the <Link href="/charter">charter</Link> says:
          a proposal passes when no one on the roll has a reasoned objection, one that says how the
          proposal would harm the village&apos;s purpose. The roll of each proposal is every member
          at {roll} when it opens. An objection is answered with a revised proposal; when two rounds
          on one proposal end in objections, a vote of {SHARE.vote} percent of the roll decides.
          Every proposal and what came of it is written in the{" "}
          <Link href="/ledger/decisions">Register</Link>, without names.
        </p>
      </header>

      <section className="panel stack" aria-labelledby="rules">
        <h2 id="rules">How each kind passes</h2>
        <ul style={{ marginBottom: 0, paddingLeft: "1.2rem" }}>
          <li>
            <strong>A decision</strong> (charter section 4) passes when no one on the roll objects
            and more than half the roll answers. Silence is not consent: a round where too few
            answer decides nothing. It runs {WINDOW_DAYS.decision.min} to {WINDOW_DAYS.decision.max}{" "}
            days.
          </li>
          <li>
            <strong>A charter amendment</strong> (section 15) is open for comment at least{" "}
            {WINDOW_DAYS.amendment.min} days and passes when no one objects and {SHARE.amendment}{" "}
            percent of the whole roll consents; {SHARE.protected} percent if it changes the purpose,
            leaving or due process.
          </li>
          <li>
            <strong>A vote</strong> (section 4.3) decides a proposal two rounds could not reach
            consent on. It passes when {SHARE.vote} percent of the whole roll votes yes, and it is
            secret: the portal shows only its counts, though those who run the database could read
            each answer.
          </li>
        </ul>
        <p className="muted" style={{ marginBottom: 0 }} data-standing="">
          {mayPropose && (ROLL_STAGES as readonly string[]).includes(member.stage)
            ? "You are in the founding circle: you are on the roll of every proposal that opens while you are, and you may bring proposals."
            : mayPropose
              ? `You are the founder: you may bring and withdraw proposals, and you see the circle's answers, but only members at ${roll} answer.`
              : `You are at ${stageOf(member.stage).label.toLowerCase()}: you can read every proposal here, and you will answer them once you are at ${roll}.`}
        </p>
      </section>

      <section className="stack" aria-labelledby="open">
        <h2 id="open">Open proposals</h2>
        {open.length ? (
          <ul className={styles.list} data-open-proposals={open.length}>
            {open.map((r) => (
              <li key={r.id} className={styles.item}>
                <h3>
                  <Link href={`/members/decisions/${r.id}`}>
                    Proposal {r.id}: {r.title}
                  </Link>
                </h3>
                <p className={styles.meta}>
                  {KIND_LABEL[r.kind]}
                  {r.follows ? `, following proposal ${r.follows}` : ""}. Closes{" "}
                  {when.format(r.closes_at)} UTC.
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ marginBottom: 0 }}>None is open.</p>
        )}
      </section>

      {mayPropose ? (
        <section className="panel stack" aria-labelledby="propose-h" id="propose">
          <h2 id="propose-h">
            {follow
              ? follow.kind === "vote"
                ? `Put proposal ${follow.from.id} to a vote`
                : `Revise proposal ${follow.from.id}`
              : "Bring a proposal"}
          </h2>
          {follow?.refused ? (
            <p role="alert" className="form-error" style={{ marginBottom: 0 }}>
              {follow.refused}
            </p>
          ) : (
            <>
              <p className="muted" style={{ marginBottom: 0 }}>
                {follow
                  ? follow.kind === "vote"
                    ? `Two rounds on this proposal ended in objections, so a vote of ${SHARE.vote} percent of the roll may decide it. Its words start as the last round's; say in the reasons why it should pass despite the objections.`
                    : "It starts from the earlier proposal's words: change what answers the objections, and say how in the reasons."
                  : "Write what the circle decides and why. Once open, its words and dates are fixed: to change them, withdraw it and bring a revised one."}
              </p>
              <ActionForm action={openProposalAction} submit="Open the proposal" busy="Opening…">
                <input type="hidden" name="follows" value={follow ? String(follow.from.id) : ""} />
                {follow ? (
                  <input type="hidden" name="kind" value={kind} />
                ) : (
                  <label className="field">
                    <span>Kind</span>
                    <select name="kind" defaultValue="decision">
                      <option value="decision">{KIND_LABEL.decision}</option>
                      <option value="amendment">{KIND_LABEL.amendment}</option>
                    </select>
                  </label>
                )}
                <label className="field">
                  <span>Title</span>
                  <input
                    name="title"
                    required
                    minLength={LIMITS.title.min}
                    maxLength={LIMITS.title.max}
                    defaultValue={follow?.from.title ?? ""}
                  />
                </label>
                <label className="field">
                  <span>The proposal: what the circle decides</span>
                  <textarea
                    name="body"
                    rows={8}
                    required
                    minLength={LIMITS.body.min}
                    maxLength={LIMITS.body.max}
                    defaultValue={follow?.from.body ?? ""}
                  />
                </label>
                <label className="field">
                  <span>The reasons: why, written in the Register with the decision</span>
                  <textarea
                    name="reasons"
                    rows={5}
                    required
                    minLength={LIMITS.reasons.min}
                    maxLength={LIMITS.reasons.max}
                    defaultValue={follow?.from.reasons ?? ""}
                  />
                </label>
                {kind !== "amendment" ? (
                  <label className="field">
                    <span>Spend terms, for a resolution of the treasury (optional)</span>
                    <textarea
                      name="terms"
                      rows={3}
                      maxLength={LIMITS.terms.max}
                      spellCheck={false}
                      placeholder={"Pay 40,000 sats to tb1q...\nFee at most 1,000 sats"}
                      defaultValue={follow?.from.terms ?? ""}
                    />
                    <span className="hint">
                      One line for each payment and one fee cap, as the{" "}
                      <Link href="/treasury/check">spend checker</Link> reads them, on test networks
                      for now{follow ? "" : "; a decision only, never an amendment"}. Put addresses
                      here, not in the words: the words are published when it closes, the terms only
                      by their hash, and members on the roll see them in the portal.
                    </span>
                  </label>
                ) : null}
                <label className="field">
                  <span>Days it is open</span>
                  <input
                    type="number"
                    name="days"
                    required
                    min={WINDOW_DAYS[kind].min}
                    max={WINDOW_DAYS.amendment.max}
                    defaultValue={WINDOW_DAYS[kind].default}
                  />
                  <span className="hint">
                    A decision or a vote runs {WINDOW_DAYS.decision.min} to{" "}
                    {WINDOW_DAYS.decision.max} days ({WINDOW_DAYS.vote.max} for a vote); an
                    amendment {WINDOW_DAYS.amendment.min} to {WINDOW_DAYS.amendment.max}.
                  </span>
                </label>
                {kind === "decision" || kind === "amendment" ? (
                  <label className="check">
                    <input
                      type="checkbox"
                      name="protected"
                      defaultChecked={follow?.from.protected ?? false}
                    />
                    <span>
                      An amendment that changes the purpose (section 1), leaving (section 8) or due
                      process (section 9): it needs {SHARE.protected} percent.
                    </span>
                  </label>
                ) : null}
              </ActionForm>
            </>
          )}
        </section>
      ) : null}

      <section className="stack" aria-labelledby="closed">
        <h2 id="closed">Closed</h2>
        {closed.length ? (
          <ul className={styles.list} data-closed-proposals={closed.length}>
            {closed.map((r) => (
              <li key={r.id} className={styles.item}>
                <h3>
                  <Link href={`/members/decisions/${r.id}`}>
                    Proposal {r.id}: {r.title}
                  </Link>
                </h3>
                <p className={styles.meta}>
                  {KIND_LABEL[r.kind]}. {r.outcome ? OUTCOME_LABEL[r.outcome] : ""}
                  {r.closed_at ? `, ${when.format(r.closed_at)} UTC` : ""}.
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ marginBottom: 0 }}>None yet.</p>
        )}
      </section>
    </>
  );
}
