import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { ActionForm } from "@/components/portal/ActionForm";
import styles from "@/components/Records.module.css";
import {
  type Due,
  dayName,
  isoDay,
  LIMITS,
  MAX_REMINDERS,
  ruleShares,
  schedule,
  stateOf,
} from "@/lib/reminders";
import { BLOCKS_PER_DAY } from "@/lib/watch";
import { requireViewer } from "@/server/auth/viewer";
import { sendNoticesQuietly } from "@/server/notices";
import { presets, type Reminder, refreshRule, remindersOf } from "@/server/reminders";
import { addAction, deleteAction, refreshedAction } from "./actions";
import { LockField } from "./LockField";

export const metadata: Metadata = { title: "Reminders" };
export const dynamic = "force-dynamic";

const KIND: Record<Due["kind"], string> = {
  planned: "Planned refresh",
  alert: "Reminder",
  open: "May open",
};
const STATE = {
  fine: { label: "Not yet due", tone: styles.clear },
  planned: { label: "Refresh due", tone: styles.unknown },
  alert: { label: "Refresh it now", tone: styles.short },
  open: { label: "May be open", tone: styles.short },
} as const;

const pct = (x: number) => `${Math.round(x * 100)} percent`;
const days = (blocks: number) => Math.round(blocks / BLOCKS_PER_DAY).toLocaleString("en-US");

export default async function Reminders({
  searchParams,
}: {
  searchParams: Promise<{ refreshed?: string; deleted?: string }>;
}) {
  const [viewer, done] = await Promise.all([requireViewer(), searchParams]);
  // Reminders already due go out after the page is sent, as the daily job would send them.
  after(sendNoticesQuietly);
  const rows = await remindersOf(viewer.memberId);
  const rule = refreshRule();
  const shares = ruleShares(rule);
  const offered = presets();
  const now = new Date();
  const alerts = shares.alerts.map(pct);

  return (
    <>
      <header>
        <p className="label">Reminders</p>
        <h1>Refresh reminders</h1>
        <p className="lede">
          A wallet with a relative timelock, like the{" "}
          <Link href="/treasury/inheritance">inheritance template</Link>, lets its other path spend
          once the coins have sat unmoved for the lock&apos;s length. Tell the portal when they last
          moved, and it emails you well before that day. Only for a wallet like that: without one,
          there is nothing to do here.
        </p>
        {done.deleted === "1" ? (
          <p role="status" className="form-ok" style={{ marginTop: "0.75rem" }}>
            Deleted. No more reminders go out for that wallet.
          </p>
        ) : done.refreshed ? (
          <p role="status" className="form-ok" style={{ marginTop: "0.75rem" }}>
            Marked refreshed. Its dates below start again from the day of the refresh: download them
            again for your calendar.
          </p>
        ) : null}
      </header>

      <section className="panel stack" aria-labelledby="keeps-h">
        <h2 id="keeps-h">What the portal keeps</h2>
        <p style={{ margin: 0 }}>
          Only the name you give each wallet, its lock&apos;s length and the day its coins last
          moved. Never an address, a descriptor or an amount: the portal cannot see the wallet, so
          it cannot tell when you refresh it. Mark it refreshed here when you do, and the reminders
          start again from that day. The emails name the days, never the wallet.
        </p>
        <p className="muted" style={{ margin: 0 }}>
          A reminder is a backstop, not a guarantee: an email can be lost or go unread. Keep the
          refresh in your own calendar too (each wallet&apos;s dates download as a calendar file),
          and keep the wallet&apos;s descriptor with your will.
        </p>
      </section>

      <section className="stack" aria-labelledby="yours-h">
        <h2 id="yours-h">Your reminders</h2>
        {rows.length ? (
          <ul className={styles.list} data-reminders={rows.length}>
            {rows.map((r) => (
              <ReminderItem
                key={r.id}
                r={r}
                s={schedule(r.lock_blocks, r.moved_on, rule)}
                now={now}
              />
            ))}
          </ul>
        ) : (
          <p className="muted" style={{ margin: 0 }} data-reminders="0">
            None yet. Set them below for a wallet with a relative timelock, or try such a wallet
            first on a test network in the <Link href="/treasury/lab">contract lab</Link>.
          </p>
        )}
      </section>

      <section className="panel stack" aria-labelledby="add-h" id="add">
        <h2 id="add-h">Set reminders for a wallet</h2>
        {rows.length >= MAX_REMINDERS ? (
          <p style={{ margin: 0 }} data-full="">
            You have {MAX_REMINDERS} reminders, the most there can be. Delete one you no longer need
            to set another.
          </p>
        ) : (
          <ActionForm action={addAction} submit="Set the reminders" busy="Setting…">
            <label className="field">
              <span>Your name for the wallet</span>
              <input
                name="label"
                required
                minLength={LIMITS.label.min}
                maxLength={LIMITS.label.max}
                placeholder="Inheritance wallet"
                autoComplete="off"
              />
              <span className="hint">Shown here only, never in an email.</span>
            </label>
            <LockField offered={offered} min={LIMITS.blocks.min} max={LIMITS.blocks.max} />
            <label className="field">
              <span>The day its coins last moved</span>
              <input type="date" name="moved_on" required defaultValue={isoDay(now)} />
              <span className="hint">
                The day they were confirmed in a block, as your wallet shows it. With several coins,
                the one that moved longest ago.
              </span>
            </label>
          </ActionForm>
        )}
      </section>

      <section className="panel stack" aria-labelledby="how-h">
        <h2 id="how-h">How the dates are found</h2>
        <ul className="stack" style={{ margin: 0 }}>
          <li>
            <strong>The treasury&apos;s own rule.</strong> The village plans to refresh{" "}
            <Link href="/treasury/treasury">its treasury</Link> at {pct(shares.planned)} of the lock
            and warns at {alerts.slice(0, -1).join(", ")} and {alerts.at(-1)}. Your reminders follow
            the same rule, scaled to your lock, and one more comes when it may be open. A run sends
            only the latest one due, so a reminder set late never sends a backlog.
          </li>
          <li>
            <strong>An estimate.</strong> A block comes every ten minutes only on average, so each
            date counts {BLOCKS_PER_DAY} blocks a day from the start of the day the coins moved.
            Refresh at the planned date, not at the last reminder.
          </li>
          <li>
            <strong>Relative locks only.</strong> A lock that counts blocks since the coins moved (
            <code>older</code>) starts again when they move. A lock to a date (<code>after</code>)
            opens on that date whatever you do, so these reminders are not for it.
          </li>
          <li>
            <strong>Refreshing.</strong> Send the coins to a new address of the same wallet, from
            the wallet itself. Try it first on a test network in the{" "}
            <Link href="/treasury/lab">contract lab</Link>, where the locks are short.
          </li>
        </ul>
      </section>
    </>
  );
}

function ReminderItem({ r, s, now }: { r: Reminder; s: Due[]; now: Date }) {
  const state = STATE[stateOf(s, now)];
  return (
    <li className={styles.item} id={`reminder-${r.id}`} data-state={stateOf(s, now)}>
      <h3>{r.label}</h3>
      <p className={styles.meta}>
        A lock of {r.lock_blocks.toLocaleString("en-US")} blocks, about {days(r.lock_blocks)} days.
        Its coins last moved on {dayName(r.moved_on)}
        {r.refreshed_at ? `; marked refreshed on ${dayName(r.refreshed_at)}` : ""}.
      </p>
      <span className={`tag ${styles.tone} ${state.tone}`}>{state.label}</span>
      <ol className={styles.dates} data-dates={s.length}>
        {s.map((d, i) => (
          <li key={d.at.toISOString()} data-sent={i < r.sent ? "" : undefined}>
            {KIND[d.kind]}: {dayName(d.at)}
            {i < r.sent ? ", emailed" : ""}
          </li>
        ))}
      </ol>
      <p className={styles.meta}>
        <a href={`/members/reminders/${r.id}/calendar`} download data-calendar="">
          Download these dates for your calendar
        </a>
        , as events named for the dates, never the wallet. Download them again after marking it
        refreshed, since the dates move.
      </p>
      <div className={styles.answers}>
        <ActionForm action={refreshedAction} submit="Mark it refreshed" busy="Marking…">
          <input type="hidden" name="reminder" value={r.id} />
          <label className="field">
            <span>The day of the refresh</span>
            <input type="date" name="moved_on" required defaultValue={isoDay(now)} />
          </label>
        </ActionForm>
        <details>
          <summary className="linkish">Delete…</summary>
          <ActionForm
            action={deleteAction}
            submit="Delete it"
            busy="Deleting…"
            quiet
            className="stack revoke"
          >
            <input type="hidden" name="reminder" value={r.id} />
            <label className="check">
              <input type="checkbox" name="confirm" required />
              <span>Delete the reminders for &ldquo;{r.label}&rdquo;</span>
            </label>
          </ActionForm>
        </details>
      </div>
    </li>
  );
}
