// The emails that tell a roll a round is open, and remind whoever has not answered as it nears its
// close, and that tell a member an entry in the exchange waits for them (server/notices.ts sends
// them). Each names the round's or entry's number, when it closes and where to answer, never a
// proposal's words, a region, a member or what an entry says: email is the weakest channel the
// portal uses, so what members decide and trade stays in the portal.
import { type Kind, SHARE } from "./consent.ts";

/**
 * Which roll: a proposal's (decisions by consent), a round of the vote on the location, or the one
 * member who answers an entry in the exchange.
 */
export type Roll = "consent" | "vote" | "exchange";
export type Notice = "open" | "remind";

/** A reminder goes out once the close is this near, */
export const REMIND_HOURS = 48;
/** and only to a member told of the round at least this long before, never on the heels of the notice. */
export const SETTLE_HOURS = 24;

/**
 * Whether this server sends notices: production, or a run against a database on this machine (the
 * drives). A dev server reading the production database through .env writes mail to a folder, and
 * would otherwise mark notices sent that no member ever received.
 */
export function noticesOn(env: Record<string, string | undefined>): boolean {
  if (env.VERCEL_ENV === "production") return true;
  return /@(localhost|127\.0\.0\.1)[:/]/.test(env.DATABASE_URL ?? "");
}

const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export interface NoticeRound {
  id: number;
  /** A proposal's kind; null for a round of the vote on the location or an exchange entry. */
  kind: Kind | null;
  /** When it closes; for an exchange entry, when it lapses unconfirmed. */
  closes_at: Date;
}

export interface NoticeText {
  subject: string;
  /** Paragraphs, in order. */
  lines: string[];
  /** Where to answer, on the site the mail names. */
  link: string;
  /** Idempotency key: one notice of each kind a member a round, however often it is retried. */
  key: string;
}

const RULE: Record<Kind, string> = {
  decision:
    "Read it in the portal, then consent, or object with a reason saying how it would harm the village's purpose. Silence is not consent: it is adopted only when more than half the roll answers and no one objects.",
  amendment: `Read it in the portal, then consent, or object with a reason. A charter amendment needs no objection and the consent of ${SHARE.amendment} percent of the roll, or ${SHARE.protected} percent where it touches the purpose, leaving or due process.`,
  vote: `Read it in the portal and vote yes or no. It passes only when ${SHARE.vote} percent of the whole roll votes yes, so a vote not cast weighs the same as a no.`,
};

/** The text of one notice to one member of a roll. */
export function noticeText(
  roll: Roll,
  notice: Notice,
  r: NoticeRound,
  memberId: string,
  origin: string,
): NoticeText {
  const closes = `${when.format(r.closes_at)} UTC`;
  const key = `notice-${roll}-${r.id}-${memberId}-${notice}`;
  if (roll === "exchange") {
    const link = `${origin}/members/exchange`;
    const what =
      "Who recorded it, the hours and what was done are in the portal only, never in email.";
    return notice === "open"
      ? {
          subject: `Entry ${r.id} in the exchange waits for you`,
          lines: [
            `A member recorded entry ${r.id} in the exchange with you. It counts only once you confirm it, and lapses unconfirmed on ${closes}.`,
            `Confirm it in the portal if it is right, or decline it. ${what}`,
            "You get this because you are in the exchange. One reminder follows if it still waits two days before it lapses.",
          ],
          link,
          key,
        }
      : {
          subject: `Entry ${r.id} in the exchange lapses ${when.format(r.closes_at).split(" at ")[0]}`,
          lines: [
            `Entry ${r.id} in the exchange still waits for you, and lapses unconfirmed on ${closes}.`,
            `Confirm it in the portal if it is right, or decline it. ${what} This is the only reminder.`,
          ],
          link,
          key,
        };
  }
  if (roll === "vote") {
    const link = `${origin}/members/vote`;
    return notice === "open"
      ? {
          subject: `Round ${r.id} of the vote on the location is open`,
          lines: [
            `The founding circle's vote on where the village goes is open until ${closes}, and you are on its roll.`,
            "Rank the regions on the shortlist in the portal; you can change your ballot until it closes. The round binds only when more than half the roll votes.",
            "You get this because you were a candidate, founding member or resident when the round opened. One reminder follows if you have not voted two days before it closes.",
          ],
          link,
          key,
        }
      : {
          subject: `Round ${r.id} of the vote on the location closes ${when.format(r.closes_at).split(" at ")[0]}`,
          lines: [
            `Round ${r.id} of the founding circle's vote on the location closes on ${closes}, and you have not voted yet.`,
            "The round binds only when more than half the roll votes. This is the only reminder.",
          ],
          link,
          key,
        };
  }
  const kind = r.kind ?? "decision";
  const link = `${origin}/members/decisions/${r.id}`;
  const words = "Its words are in the portal only, never in email.";
  return notice === "open"
    ? {
        subject:
          kind === "vote"
            ? `Proposal ${r.id} goes to a vote of ${SHARE.vote} percent`
            : `Proposal ${r.id} is open for your answer`,
        lines: [
          kind === "vote"
            ? `Proposal ${r.id} to the founding circle is put to a vote, open until ${closes}, and you are on its roll.`
            : `Proposal ${r.id} to the founding circle is open until ${closes}, and you are on its roll.`,
          `${RULE[kind]} ${words}`,
          "You get this because you were a founding member or resident when it opened. One reminder follows if you have not answered two days before it closes.",
        ],
        link,
        key,
      }
    : {
        subject: `Proposal ${r.id} closes ${when.format(r.closes_at).split(" at ")[0]}`,
        lines: [
          `Proposal ${r.id} to the founding circle closes on ${closes}, and you have not answered yet.`,
          `${RULE[kind]} ${words} This is the only reminder.`,
        ],
        link,
        key,
      };
}
