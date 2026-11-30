import "server-only";
import { pg } from "./db";

export interface Doc {
  id: string;
  version: number;
  title: string;
  kind: "intent" | "conduct" | "privacy" | "agreement";
  binding: boolean;
  body: string;
  sha256: string;
  published_at: Date;
}

export interface Signature {
  id: string;
  doc_id: string;
  doc_version: number;
  doc_sha256: string;
  signed_name: string;
  statement: string;
  key_address: string | null;
  signed_at: Date;
}

/** The latest version of each document that members sign (privacy notices are only read). */
export async function signableDocs(): Promise<Doc[]> {
  return pg()<Doc[]>`
    select distinct on (id) id, version, title, kind, binding, body, sha256, published_at
      from asylon.documents where kind <> 'privacy'
     order by id, version desc`;
}

export async function latestDoc(id: string): Promise<Doc | undefined> {
  const [d] = await pg()<Doc[]>`
    select id, version, title, kind, binding, body, sha256, published_at
      from asylon.documents where id = ${id} order by version desc limit 1`;
  return d;
}

export async function signaturesOf(memberId: string): Promise<Signature[]> {
  return pg()<Signature[]>`
    select id, doc_id, doc_version, doc_sha256, signed_name, statement, key_address, signed_at
      from asylon.signatures where member_id = ${memberId} and revoked_at is null
     order by signed_at desc`;
}

/** The header lines and the body of a Register file, for display. */
export function splitHeader(text: string): { summary: string; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  const summary = /(?:^|\n)summary:\s*(.*)/.exec(m?.[1] ?? "")?.[1] ?? "";
  return { summary, body: (m?.[2] ?? text).trim() };
}

/** Order members meet the documents in. */
export const DOC_ORDER = ["letter-of-intent", "code-of-conduct", "charter"];
export const byDocOrder = (a: { id: string }, b: { id: string }) => {
  const ia = DOC_ORDER.indexOf(a.id);
  const ib = DOC_ORDER.indexOf(b.id);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
};
