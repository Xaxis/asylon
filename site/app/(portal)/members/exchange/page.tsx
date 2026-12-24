import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { ActionForm } from "@/components/portal/ActionForm";
import styles from "@/components/Records.module.css";
import {
  ANSWER_DAYS,
  hours,
  isoDay,
  LIMITS,
  MAX_ENTRY_MINUTES,
  RECORD_WITHIN_DAYS,
  STATUS_LABEL,
} from "@/lib/exchange";
import { stageOf } from "@/lib/stages";
import { requireViewer } from "@/server/auth/viewer";
import {
  accountOf,
  accounts,
  type Entry as EntryRow,
  entriesOf,
  exchangeLimits,
  mayTrade,
} from "@/server/exchange";
import { getMember } from "@/server/members";
import { sendNoticesQuietly } from "@/server/notices";
import { answerAction, joinAction, leaveAction, recordAction } from "./actions";

export const metadata: Metadata = { title: "Exchange" };
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
const dayOf = (iso: string) => day.format(new Date(`${iso}T00:00:00Z`));

export default async function Exchange() {
  const viewer = await requireViewer();
  // Notices due go out after the page is sent: a reminder is due by the hour, not by the day.
  after(sendNoticesQuietly);
  const member = await getMember(viewer.memberId);
  const limits = exchangeLimits();
  const may = mayTrade(member.stage);
  const account = await accountOf(viewer.memberId);

  const rules = (
    <ul className="stack" style={{ margin: 0 }}>
      <li>
        <strong>Hours, not money.</strong> An hour of anyone&apos;s work counts the same as an hour
        of anyone else&apos;s. Hours are never redeemable for dollars or bitcoin, never sold or
        given away, and no one can be made to pay a balance back: it is a promise between
        neighbours, kept in work.
      </li>
      <li>
        <strong>Only hours of work.</strong> Food or goods you made are recorded as the hours they
        took, never at a price. Nothing here is for a business: trade what you do for one another.
      </li>
      <li>
        <strong>Everyone starts at zero.</strong> When you give an hour of work your balance goes up
        an hour and the other member&apos;s goes down one, so all the balances together are always
        zero.
      </li>
      <li>
        <strong>Limits.</strong> A balance may go down to {hours(-limits.debit)} and up to{" "}
        {hours(limits.credit)}, so no one runs up more than the others can carry.
      </li>
      <li>
        <strong>Both sides agree.</strong> One of you records an entry and the other confirms it
        within {ANSWER_DAYS} days; only a confirmed entry counts. A mistake is put right with an
        entry the other way.
      </li>
      <li>
        <strong>Who sees what.</strong> Everyone in the exchange sees every balance. What an entry
        says is seen only by its two sides. The public ledger holds a salted fingerprint of each
        confirmed entry, never who or what.
      </li>
      <li>
        <strong>Leaving.</strong> You can leave once your balance is back to zero. Your past entries
        stay, since the other members&apos; balances rest on them; if an account is erased, its
        balance stays in view as former members&apos;.
      </li>
      <li>
        <strong>Tax.</strong> Where you pay tax, hours you receive may still count as income. The{" "}
        <Link href="/research/bitcoin-contracts#28-internal-exchange-a-ledger-that-is-not-money-before-any-e-cash">
          research
        </Link>{" "}
        says what is known in the United States and Uruguay, and what is not.
      </li>
      <li>
        The shared work each adult gives the village under the <Link href="/charter">charter</Link>{" "}
        is not traded here: this is for what members do for one another.
      </li>
    </ul>
  );

  const head = (
    <header>
      <p className="label">Exchange</p>
      <h1>Hours between members</h1>
      <p className="lede">
        A ledger of hours, so members can trade work without dollars: an hour you give is an hour
        credited to you, and an hour you receive is one you give back in work, never in money.
      </p>
    </header>
  );

  if (!account) {
    return (
      <>
        {head}
        {may ? (
          <section className="panel stack" aria-labelledby="join" id="join-form">
            <h2 id="join">Join the exchange</h2>
            {rules}
            <ActionForm action={joinAction} submit="Join the exchange" busy="Joining…">
              <label className="check">
                <input type="checkbox" name="understood" required />
                <span>
                  I understand that hours are not money: never redeemable or sold, and no one can be
                  made to pay a balance back.
                </span>
              </label>
            </ActionForm>
          </section>
        ) : (
          <section className="panel stack" aria-labelledby="who" data-standing="">
            <h2 id="who">Who trades here</h2>
            <p style={{ marginBottom: 0 }}>
              The exchange opens to members at candidate, founding member or resident: those the
              village has met. You are at {stageOf(member.stage).label.toLowerCase()}. The{" "}
              <Link href="/members">path to join</Link> says what comes next.
            </p>
          </section>
        )}
      </>
    );
  }

  const [{ accounts: all, former }, entries] = await Promise.all([
    accounts(),
    entriesOf(viewer.memberId),
  ]);
  const mine = all.find((a) => a.member_id === viewer.memberId);
  const balance = mine?.balance ?? 0;
  const waiting = entries.filter((e) => e.status === "pending" && !e.mine);
  const others = all.filter((a) => a.member_id !== viewer.memberId && mayTrade(a.stage));
  const sum = all.reduce((t, a) => t + a.balance, former);

  return (
    <>
      {head}

      <section className="panel stack" aria-labelledby="balance-h">
        <h2 id="balance-h">Your balance</h2>
        <p className={styles.figure} data-balance={balance}>
          {hours(balance)}
        </p>
        <p className="muted" style={{ margin: 0 }}>
          {balance > 0
            ? `Members have received ${hours(balance)} more of your work than you of theirs.`
            : balance < 0
              ? `You have received ${hours(-balance)} more work than you have given, which you give back in work.`
              : "Even: you have given as much as you have received."}{" "}
          It may go down to {hours(-limits.debit)} and up to {hours(limits.credit)}.
        </p>
      </section>

      {waiting.length ? (
        <section className="stack" aria-labelledby="waiting-h">
          <h2 id="waiting-h">Waiting for you</h2>
          <ul className={styles.list} data-waiting={waiting.length}>
            {waiting.map((e) => (
              <li key={e.id} className={styles.item} data-entry={e.id}>
                <h3>
                  {e.side === "gave"
                    ? `You gave ${e.other} ${hours(e.minutes)}`
                    : `${e.other} gave you ${hours(e.minutes)}`}
                </h3>
                <p className={styles.meta}>
                  On {dayOf(e.done_on)}, recorded by {e.other} on {day.format(e.recorded_at)}.
                  Confirm it within {ANSWER_DAYS} days of that, or it lapses.
                </p>
                <p className={styles.note}>{e.what}</p>
                <div className={styles.answers}>
                  <ActionForm action={answerAction} submit="Confirm it" busy="Confirming…">
                    <input type="hidden" name="entry" value={e.id} />
                    <input type="hidden" name="how" value="confirm" />
                  </ActionForm>
                  <ActionForm action={answerAction} submit="Decline it" busy="Declining…" quiet>
                    <input type="hidden" name="entry" value={e.id} />
                    <input type="hidden" name="how" value="decline" />
                  </ActionForm>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="panel stack" aria-labelledby="record-h" id="record">
        <h2 id="record-h">Record an exchange</h2>
        {!may ? (
          <p style={{ marginBottom: 0 }} data-standing="">
            Only members at candidate, founding member or resident record new entries. Your balance
            and your entries stay here.
          </p>
        ) : !others.length ? (
          <p style={{ marginBottom: 0 }} data-alone="">
            No one else is in the exchange yet. Entries can be recorded once another member joins.
          </p>
        ) : (
          <ActionForm action={recordAction} submit="Record it" busy="Recording…">
            <fieldset className="field">
              <legend>Which way</legend>
              <label className="check">
                <input type="radio" name="side" value="gave" required />
                <span>I gave the work</span>
              </label>
              <label className="check">
                <input type="radio" name="side" value="received" required />
                <span>I received the work</span>
              </label>
            </fieldset>
            <label className="field">
              <span>The other member</span>
              <select name="other" required defaultValue="">
                <option value="" disabled>
                  Choose a member
                </option>
                {others.map((a) => (
                  <option key={a.member_id} value={a.member_id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Hours</span>
              <input
                name="hours"
                inputMode="decimal"
                required
                placeholder="1.5"
                autoComplete="off"
              />
              <span className="hint">
                In quarter hours, at most {hours(MAX_ENTRY_MINUTES)} an entry.
              </span>
            </label>
            <label className="field">
              <span>The day it was done</span>
              <input type="date" name="done_on" required defaultValue={isoDay(new Date())} />
              <span className="hint">Within the last {RECORD_WITHIN_DAYS} days.</span>
            </label>
            <label className="field">
              <span>What was done</span>
              <textarea name="what" rows={2} maxLength={LIMITS.what.max} required />
            </label>
          </ActionForm>
        )}
      </section>

      <section className="stack" aria-labelledby="entries-h">
        <h2 id="entries-h">Your entries</h2>
        {entries.length ? (
          <ul className={styles.list} data-entries={entries.length}>
            {entries.map((e) => (
              <EntryItem key={e.id} e={e} />
            ))}
          </ul>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            None yet.
          </p>
        )}
      </section>

      <section className="stack" aria-labelledby="balances-h">
        <h2 id="balances-h">Every balance</h2>
        <div className="table-scroll">
          <table className="data" data-balances={all.length}>
            <thead>
              <tr>
                <th scope="col">Member</th>
                <th scope="col">Stage</th>
                <th scope="col" className="num">
                  Balance
                </th>
              </tr>
            </thead>
            <tbody>
              {all.map((a) => (
                <tr key={a.member_id} data-member={a.member_id === viewer.memberId ? "me" : ""}>
                  <td>{a.member_id === viewer.memberId ? `${a.name} (you)` : a.name}</td>
                  <td>{stageOf(a.stage).label}</td>
                  <td className="num">{hours(a.balance)}</td>
                </tr>
              ))}
              {former ? (
                <tr data-former="">
                  <td>Former members</td>
                  <td>Erased accounts</td>
                  <td className="num">{hours(former)}</td>
                </tr>
              ) : null}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>
                  All together
                </th>
                <td className="num" data-sum={sum}>
                  {hours(sum)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className="panel stack" aria-labelledby="rules-h">
        <h2 id="rules-h">The rules</h2>
        {rules}
      </section>

      <section className="panel stack" aria-labelledby="leave-h" id="leave">
        <h2 id="leave-h">Leave the exchange</h2>
        <ActionForm action={leaveAction} submit="Leave the exchange" busy="Leaving…" quiet>
          <label className="check">
            <input type="checkbox" name="confirm" required />
            <span>
              I am leaving the exchange. This works only at a balance of zero with nothing waiting.
            </span>
          </label>
        </ActionForm>
      </section>
    </>
  );
}

function EntryItem({ e }: { e: EntryRow }) {
  return (
    <li className={styles.item} id={`entry-${e.id}`} data-entry={e.id} data-status={e.status}>
      <h3>
        {e.side === "gave"
          ? `You gave ${e.other} ${hours(e.minutes)}`
          : `${e.other} gave you ${hours(e.minutes)}`}
      </h3>
      <p className={styles.meta}>
        On {dayOf(e.done_on)}. {e.mine ? "You recorded it" : `${e.other} recorded it`} on{" "}
        {day.format(e.recorded_at)}
        {e.answered_at && e.status !== "pending"
          ? `; ${e.status === "cancelled" ? "withdrawn" : e.status} on ${day.format(e.answered_at)}`
          : ""}
        {e.ledger_seq ? `, ledger entry ${e.ledger_seq}` : ""}.
      </p>
      <p className={styles.note}>{e.what}</p>
      <span
        className={`tag ${styles.tone} ${e.status === "confirmed" ? styles.clear : e.status === "pending" ? styles.unknown : styles.short}`}
      >
        {STATUS_LABEL[e.status]}
      </span>
      {e.status === "pending" && e.mine ? (
        <details>
          <summary className="linkish">Withdraw…</summary>
          <ActionForm
            action={answerAction}
            submit="Withdraw it"
            busy="Withdrawing…"
            quiet
            className="stack revoke"
          >
            <input type="hidden" name="entry" value={e.id} />
            <input type="hidden" name="how" value="withdraw" />
            <label className="check">
              <input type="checkbox" name="confirm" required />
              <span>
                Withdraw this entry before {e.other} answers it: it stays listed as withdrawn
              </span>
            </label>
          </ActionForm>
        </details>
      ) : null}
    </li>
  );
}
