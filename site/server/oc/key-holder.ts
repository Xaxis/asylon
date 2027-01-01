// Who holds a key, read from orangecheck's public key-holder records before Asylon counts a key
// proof, or a pledge, ballot or agreement signed with a key (oc-attest-protocol KEY-HOLDER.md,
// sections 7 and 8). orangecheck holds an identity key for each account that has no wallet, and a
// signature by that key is orangecheck's, not the member's, until the member takes the key over.
//
// The rule is switched on in steps, as KEY-HOLDER asks of every verifier: off, then report (read,
// log how long the read took, refuse nothing), then enforce. It is a constant, not a setting, so
// the public repository shows which step is in force and when it changed.
//
// No evidence is passed. A key proof's text is written by this server before the records are read,
// so it is not a live answer, and a pledge, ballot or agreement signature carries no anchor of its
// own when it is checked. With none, a key orangecheck holds is refused, a key taken over counts,
// and an address with no record is plain Bitcoin (KEY-HOLDER section 8).
//
// Plain Node runs this file too (its test), so it has no "server-only" and no path aliases.
import type { KeyHolderRule, KeyHolderRuleLine, RuleVerdict } from "@orangecheck/keys/rule";

/** The first issuer, named in KEY-HOLDER.md section 5 (oc-attest-protocol, commit 7f230904). */
export const KEY_HOLDER_ISSUER = "bc1qc65dc34e2dregjugefw4xzw9n4jgqm38hcetjx";

/**
 * The step in force: enforce since 2027-01-01, once the first real takeover read back as accepted
 * under orangecheck's published check; orangecheck's own sites switch on their own schedule. Report
 * ran from 2026-12-07 and refused nothing. When too few relays answer, a read is unread: each of the
 * four surfaces then says to try again in a few minutes, and a ballot counts unsigned. To roll back,
 * set it to "report" and deploy.
 */
export const KEY_HOLDER_RULE: KeyHolderRule = "enforce";

/** How long one read may take. Past it, enforce reads the key as unread, and report logs it. */
export const KEY_HOLDER_BUDGET_MS = 8_000;

/** Where a key is counted, as each log line names it. */
export type KeySurface = "key_proof" | "pledge" | "ballot" | "agreement";

/** Why a key does not count: unread is never final, and means try again later. */
export type NotCounted = "unread" | "orangecheck_held" | "retired" | "refused";

export type KeyHolder = { counts: true } | { counts: false; why: NotCounted };

/** A judge as `ruledJudge` gives it: report always accepts, enforce gives the verdict. */
export type Judge = (address: string) => Promise<RuleVerdict>;

/** The verdict as Asylon acts on it. A key orangecheck held when the signature was made is its. */
export function holderFrom(verdict: RuleVerdict): KeyHolder {
  if (verdict.accept) return { counts: true };
  switch (verdict.reason) {
    case "unread":
      return { counts: false, why: "unread" };
    case "orangecheck_held":
    case "before_takeover":
      return { counts: false, why: "orangecheck_held" };
    case "retired":
      return { counts: false, why: "retired" };
    default:
      return { counts: false, why: "refused" };
  }
}

/**
 * Whether `address` counts as the member's own key on `surface`. With the rule off nothing is read.
 * A judge that cannot be built or throws never stops a member under report, and is unread under
 * enforce, so a fault here can delay a key but never pass one orangecheck holds.
 */
export async function keyHolder(
  surface: KeySurface,
  address: string,
  {
    rule = KEY_HOLDER_RULE,
    judgeFor = hostJudge,
  }: { rule?: KeyHolderRule; judgeFor?: JudgeFor } = {},
): Promise<KeyHolder> {
  if (rule === "off") return { counts: true };
  try {
    const judge = await judgeFor(rule, surface);
    if (!judge) return rule === "enforce" ? { counts: false, why: "unread" } : { counts: true };
    return holderFrom(await judge(address));
  } catch (e) {
    console.error("key-holder: judge failed", e instanceof Error ? e.name : "unknown");
    return rule === "enforce" ? { counts: false, why: "unread" } : { counts: true };
  }
}

export type JudgeFor = (rule: KeyHolderRule, surface: KeySurface) => Promise<Judge | undefined>;

/**
 * orangecheck's own judge, as every site of its family runs it (keys 0.10): the public relays it
 * publishes to (nostr-core's defaults, which ochk.io's production sets no override of), a relay whose
 * first connection fails dialled once more, and blockstream.info's block headers with a 4 s read,
 * the package's default since 0.9.2 (a cold read from Vercel in about 0.35 s). Its entry carries the
 * relay and OpenTimestamps code, so it is loaded only when the rule is on.
 */
const hostJudge: JudgeFor = async (rule, surface) => {
  const { hostKeyHolder } = await import("@orangecheck/keys/host");
  return hostKeyHolder({
    rule,
    issuer: KEY_HOLDER_ISSUER,
    surface,
    budgetMs: KEY_HOLDER_BUDGET_MS,
    log: logLine,
    unknown: (what) => console.error(`key-holder: the ${what} setting is not one the judge reads`),
  });
};

/** One line per read: the surface, the verdict's kind, the refusals and how long it took. Never an address. */
function logLine(line: KeyHolderRuleLine) {
  console.log(`key-holder ${JSON.stringify(line)}`);
}

/** What a member reads when a key does not count, by surface: a key proof, or a signed record. */
export function notCountedMessage(why: NotCounted, surface: KeySurface): string {
  const reason = {
    unread: "We couldn't read the public record of who holds that key just now.",
    orangecheck_held:
      "orangecheck holds that key for an orangecheck account, so it isn't yours to sign with here until you take it over on ochk.app.",
    retired: "That key's public record says it was retired, so it can't sign here.",
    refused: "The public records of who holds that key don't agree, so it can't sign here.",
  }[why];
  const next =
    why === "unread"
      ? {
          key_proof: "Try again in a few minutes; the message stays good for an hour.",
          pledge: "Try again in a few minutes, or record the pledge without a key.",
          agreement: "Try again in a few minutes, or sign without a key.",
          ballot:
            "It counts without the signature. To sign it, change your ballot again in a few minutes and sign that.",
        }[surface]
      : {
          key_proof: "It isn't added to your keys.",
          pledge: "Record the pledge without a key, or with another of yours.",
          agreement: "Sign without a key, or with another of yours.",
          ballot: "It counts without the signature.",
        }[surface];
  return `${reason} ${next}`;
}
