/**
 * The Register's plain-text documents: agreements/<id>/v<version>.md, each with a short header
 *
 *   ---
 *   title: Letter of intent
 *   kind: intent
 *   binding: false
 *   summary: One sentence.
 *   ---
 *
 * The SHA-256 of the whole file, header included, as UTF-8 bytes with LF line endings, is the
 * document's identity. A published version never changes; a change is a new version.
 */
import { messagesOpen } from "./messages.ts";

export interface RegisterDoc {
  id: string;
  version: number;
  title: string;
  kind: "intent" | "conduct" | "privacy" | "agreement";
  binding: boolean;
  summary: string;
  body: string;
  /** The full file text that is hashed. */
  text: string;
}

export function parseRegisterDoc(id: string, version: number, text: string): RegisterDoc {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!m?.[1] || m[2] === undefined) throw new Error(`${id} v${version}: missing header`);
  const head: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) head[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  const kind = head.kind as RegisterDoc["kind"];
  if (!head.title || !["intent", "conduct", "privacy", "agreement"].includes(kind)) {
    throw new Error(`${id} v${version}: header needs a title and a kind`);
  }
  return {
    id,
    version,
    title: head.title,
    kind,
    binding: head.binding === "true",
    summary: head.summary ?? "",
    body: m[2].trim(),
    text,
  };
}

/** The exact text a member signs for a document, with or without a key. */
export function signatureStatement(d: {
  id: string;
  version: number;
  title: string;
  sha256: string;
  name: string;
  memberId: string;
  at: string;
}): string {
  return [
    "Asylon signature",
    `I have read and agree to "${d.title}", version ${d.version}.`,
    `Document: ${d.id} v${d.version}`,
    `SHA-256: ${d.sha256}`,
    `Name: ${d.name}`,
    `Member: ${d.memberId}`,
    `Signed: ${d.at}`,
  ].join("\n");
}

/**
 * What to tell a member beside the newest version of a document the database holds: the latest
 * earlier version they signed, which still counts on their path (it reads any version), unless they
 * signed this one too; and a newer version the repository holds that is out for discussion but not
 * yet open for signing, because only the founder enters a version in the Register.
 */
export function versionNotes(
  published: number,
  signed: readonly number[],
  inRepository: number | undefined,
): { signedEarlier: number | null; draftAhead: number | null } {
  const earlier = signed.filter((v) => v < published);
  return {
    signedEarlier: signed.includes(published) || !earlier.length ? null : Math.max(...earlier),
    draftAhead: inRepository !== undefined && inRepository > published ? inRepository : null,
  };
}

/**
 * What publishing a version would change, read beside its Publish button. `inForce` is the newest
 * version of the same document already published; `step` names the stage a step of the path to
 * join leads to when that step asks members to sign it ("a founding member").
 */
export function publishEffect(
  d: Pick<RegisterDoc, "id" | "version" | "kind" | "binding">,
  inForce: number | undefined,
  step: string | undefined,
): string {
  if (inForce !== undefined && inForce > d.version)
    return `Older than v${inForce}, which members see now: publishing it adds it to the record and changes nothing they see.`;
  if (d.kind === "privacy") {
    // Only the document called privacy is the notice /privacy shows and the portal reads.
    if (d.id !== "privacy")
      return "Adds it to the record. No page shows it and no member signs it.";
    const opens = opensWith(d, inForce);
    return `Puts it in force on /privacy${inForce === undefined ? "" : ` in place of v${inForce}`}${opens ? `, and opens ${opens}` : ""}.`;
  }
  if (inForce !== undefined)
    return `Members are shown v${d.version} in place of v${inForce}; a signature on an earlier version still counts on their path.`;
  return `Members can read and sign it in Agreements${step ? `, as a step toward becoming ${step}` : "; it is not a step on the path to join"}${d.binding ? "" : ". A signature on it binds no one"}.`;
}

/** The part of the portal a version opens when it is published, if any. */
export function opensWith(
  d: Pick<RegisterDoc, "id" | "version">,
  inForce: number | undefined,
): string | undefined {
  if (d.id === "privacy" && !messagesOpen(inForce) && messagesOpen(d.version))
    return "Messages between members and the stewards";
  return undefined;
}
