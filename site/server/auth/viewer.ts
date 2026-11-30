/**
 * Who is looking. Every members page and server action goes through `requireViewer`, every API
 * route through `apiViewer`; the proxy already turned away requests without a live session, so
 * these are the second lock on the same door.
 */
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { readCookie } from "./browser";
import { COOKIE, findSession, type Session } from "./sessions";
import { isSteward } from "./stewards";

export interface Viewer {
  memberId: string;
  email: string;
  steward: boolean;
  session: Session;
}

async function fromToken(token: string | undefined): Promise<Viewer | undefined> {
  const found = await findSession(token);
  if (!found) return undefined;
  const s = found.session;
  return { memberId: s.memberId, email: s.email, steward: isSteward(s.email), session: s };
}

export const getViewer = cache(async (): Promise<Viewer | undefined> => {
  const jar = await cookies();
  return fromToken(jar.get(COOKIE)?.value);
});

export async function requireViewer(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/signin");
  return v;
}

export async function requireSteward(): Promise<Viewer> {
  const v = await requireViewer();
  if (!v.steward) redirect("/members");
  return v;
}

export function readSessionCookie(req: Request): string | undefined {
  return readCookie(req, COOKIE);
}

/** For route handlers: the viewer, or a 401 response to return as-is. */
export async function apiViewer(req: Request): Promise<Viewer | Response> {
  const v = await fromToken(readSessionCookie(req));
  if (v) return v;
  return new Response(JSON.stringify({ error: "signed_out", message: "Sign in first." }), {
    status: 401,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
