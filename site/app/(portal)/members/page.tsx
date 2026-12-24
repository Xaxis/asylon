import type { Metadata } from "next";
import Link from "next/link";
import { Milestone } from "@/components/portal/Milestone";
import { Journey, NextStep } from "@/components/portal/Path";
import { SHARE } from "@/lib/consent";
import { acceptance, asStage } from "@/lib/pathway";
import { dayName } from "@/lib/reminders";
import { stageOf } from "@/lib/stages";
import { founderWaits } from "@/server/admin";
import { openCounts, standing, stewardWork } from "@/server/applications";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { progress } from "@/server/members";
import { open as messagesOpen, waitingOnStewards } from "@/server/messages";
import { waitingFor } from "@/server/waiting";

export const metadata: Metadata = { title: "Members" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const until = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});
/** How long after a move the home still marks it, the first time it is opened. */
const MILESTONE_DAYS = 30;

export default async function Overview() {
  const viewer = await requireViewer();
  const [st, p, notices, history, waiting, stewarding, messages, founder] = await Promise.all([
    standing(viewer.memberId),
    progress(viewer.memberId),
    pg()<{ id: string; title: string; body: string; created_at: Date }[]>`
      select id, title, body, created_at from asylon.notices order by created_at desc limit 3`,
    pg()<{ from_stage: string | null; to_stage: string; at: Date }[]>`
      select from_stage, to_stage, at from asylon.stage_history
       where member_id = ${viewer.memberId} order by at`,
    waitingFor(viewer.memberId),
    // A steward's own work waits here too: applications to decide, calls and visits to record.
    viewer.steward ? Promise.all([openCounts(), stewardWork(), waitingOnStewards()]) : null,
    messagesOpen(),
    // And the founder's: places to decide, and a document whose publishing opens something.
    viewer.admin ? founderWaits() : null,
  ]);
  const [apps, due, asked] = stewarding ?? [null, [], 0];
  const ready = due.filter((d) => !d.recorded && d.ready).length;
  const waits: { kind: string; href: string; text: string; cta?: string }[] = [
    ...(founder?.changed
      ? [
          {
            kind: "changed",
            href: "/members/admin/documents",
            cta: "See which",
            text:
              founder.changed === 1
                ? "A published document's file has changed since: publishing stops until it is restored."
                : `${founder.changed} published documents' files have changed since: publishing stops until each is restored.`,
          },
        ]
      : []),
    ...(founder?.opens ?? []).map((d) => ({
      kind: "publish",
      href: "/members/admin/documents",
      cta: "Read and publish",
      text: `${d.title} v${d.version} waits for you to publish it: publishing opens ${d.opens}.`,
    })),
    ...(founder?.places
      ? [
          {
            kind: "places",
            href: "/members/admin/candidates",
            cta: "Decide",
            text:
              founder.places === 1
                ? "A place a member proposed waits for your decision."
                : `${founder.places} places members proposed wait for your decision.`,
          },
        ]
      : []),
    ...(apps?.pending
      ? [
          {
            kind: "applications",
            href: "/members/stewards/applications",
            cta: "Open the queue",
            text:
              apps.pending === 1
                ? "An application waits for a steward's decision."
                : `${apps.pending} applications wait for a steward's decision.`,
          },
        ]
      : []),
    ...(ready
      ? [
          {
            kind: "calls",
            href: "/members/stewards#calls",
            cta: "See who",
            text:
              ready === 1
                ? "A member has done everything else for their stage and waits on a call or a visit."
                : `${ready} members have done everything else for their stage and wait on a call or a visit.`,
          },
        ]
      : []),
    ...(asked
      ? [
          {
            kind: "inbox",
            href: "/members/stewards/messages",
            cta: "Read them",
            text:
              asked === 1
                ? "A member waits on an answer from the stewards."
                : `${asked} members wait on an answer from the stewards.`,
          },
        ]
      : []),
    ...(waiting.messages
      ? [
          {
            kind: "messages",
            href: "/members/messages",
            cta: "Read it",
            text:
              waiting.messages === 1
                ? "The stewards wrote to you."
                : `The stewards wrote to you: ${waiting.messages} messages you have not opened.`,
          },
        ]
      : []),
    ...waiting.proposals.map((r) => ({
      kind: "proposal",
      href: `/members/decisions/${r.id}`,
      text:
        r.kind === "vote"
          ? `Proposal ${r.id} is put to a vote of ${SHARE.vote} percent, and waits for your vote until ${until.format(r.closes_at)} UTC.`
          : `Proposal ${r.id} waits for your answer until ${until.format(r.closes_at)} UTC.`,
    })),
    ...(waiting.vote
      ? [
          {
            kind: "vote",
            href: "/members/vote",
            text: `Round ${waiting.vote.id} of the vote on the location waits for your ballot until ${until.format(waiting.vote.closes_at)} UTC.`,
          },
        ]
      : []),
    ...(waiting.entries.count && waiting.entries.lapses_at
      ? [
          {
            kind: "exchange",
            href: "/members/exchange",
            text:
              waiting.entries.count === 1
                ? `An entry in the exchange waits for you to confirm or decline it, until ${until.format(waiting.entries.lapses_at)} UTC.`
                : `${waiting.entries.count} entries in the exchange wait for you to confirm or decline them; the first lapses ${until.format(waiting.entries.lapses_at)} UTC.`,
          },
        ]
      : []),
    ...waiting.refresh.map((r) => ({
      kind: "refresh",
      href: `/members/reminders#reminder-${r.id}`,
      cta: "See it",
      text:
        r.state === "open"
          ? `"${r.label}" may be open to its other path since about ${dayName(r.opens_at)}: refresh it, or mark it refreshed if you have.`
          : `"${r.label}" is due a refresh: its lock opens about ${dayName(r.opens_at)}.`,
    })),
  ];
  const member = st.member;
  const stage = stageOf(member.stage);
  // When each stage was last reached: the first stage is reached on joining.
  const reached: Record<string, Date> = { interested: member.created_at };
  for (const h of history) reached[h.to_stage] = h.at;
  const moved = history.at(-1);
  const recent =
    moved &&
    moved.to_stage === member.stage &&
    moved.from_stage !== null &&
    Date.now() - moved.at.getTime() < MILESTONE_DAYS * 86_400_000;
  const approved = st.applications.find((a) => a.status === "approved" && a.stage === member.stage);

  return (
    <>
      <header>
        <p className="label">Overview</p>
        <h1>
          {member.display_name ? `Welcome back, ${member.display_name.split(" ")[0]}.` : "Welcome."}
        </h1>
        <p className="lede">{stage.short}</p>
      </header>

      {recent && moved ? (
        <Milestone
          id={`${member.id}:${member.stage}:${moved.at.toISOString()}`}
          title={`You are now ${asStage(member.stage)}`}
          text={
            approved
              ? `The stewards accepted your application on ${fmt.format(moved.at)}: you are ${acceptance(member.stage)}. ${stage.next || stage.short}`
              : `Since ${fmt.format(moved.at)}. ${stage.next || stage.short}`
          }
        />
      ) : null}

      {waits.length ? (
        <section className="panel stack" aria-labelledby="waiting" data-waiting-for={waits.length}>
          <h2 id="waiting">Waiting for you</h2>
          <ul className="stack" style={{ margin: 0 }}>
            {waits.map((w) => (
              <li key={w.href + w.kind} data-waits={w.kind}>
                {w.text} <Link href={w.href}>{w.cta ?? "Answer it"}</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <NextStep standing={st} notices={notices.length > 0} messages={messages} />

      {notices.length ? (
        <section className="panel" id="notices" aria-labelledby="notices-title">
          <h2 id="notices-title">From the stewards</h2>
          <div className="stack">
            {notices.map((n) => (
              <article key={n.id}>
                <p className="label" style={{ margin: 0 }}>
                  {fmt.format(n.created_at)}
                </p>
                <h3 style={{ fontSize: "1.1rem", margin: "0.2rem 0" }}>{n.title}</h3>
                <p style={{ margin: 0, whiteSpace: "pre-line" }}>{n.body}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <Journey standing={st} reached={reached} />

      <section className="grid three" aria-label="Your records">
        <Link className="stat" href="/members/agreements">
          <span className="num">{p.signed.length}</span>
          <span>agreements signed</span>
        </Link>
        <Link className="stat" href="/members/pledges">
          <span className="num">{p.pledges}</span>
          <span>active pledges</span>
        </Link>
        <Link className="stat" href="/members/receipts">
          <span className="num">{p.entries}</span>
          <span>ledger receipts</span>
        </Link>
      </section>
    </>
  );
}
