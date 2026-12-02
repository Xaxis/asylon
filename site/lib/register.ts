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

/** The message a member signs to prove a Bitcoin address is theirs. */
export function keyChallenge(memberId: string, address: string, day: string): string {
  return [
    "Asylon key proof",
    "I control this Bitcoin address and register it with my Asylon membership.",
    `Address: ${address}`,
    `Member: ${memberId}`,
    `Date: ${day}`,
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
