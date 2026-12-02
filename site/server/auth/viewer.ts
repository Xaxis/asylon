/**
 * Who is looking. Every members page and server action goes through `requireViewer`, every API
 * route through `apiViewer`; the proxy already turned away requests without a live session, so
 * these are the second lock on the same door.
 */
import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { readCookie } from "./browser";
import { COOKIE, findSession, type Session } from "./sessions";
import { isAdmin, isSteward } from "./stewards";

export interface Viewer {
  memberId: string;
  /** Null for a member who joined with orangecheck and has not added an address. */
  email: string | null;
  /**
   * Who did it, in the audit log: the address, or the member id for a member without one. A member
   * without an address is never a steward or the admin, who are named by address.
   */
  actor: string;
  steward: boolean;
  /** The founder (ADMIN_EMAIL), the only one who may open the admin panel. Always a steward too. */
  admin: boolean;
  session: Session;
}

async function fromToken(token: string | undefined): Promise<Viewer | undefined> {
  const found = await findSession(token);
  if (!found) return undefined;
  const s = found.session;
  return {
    memberId: s.memberId,
    email: s.email,
    actor: s.email ?? s.memberId,
    steward: s.email !== null && (await isSteward(s.email)),
    admin: s.email !== null && isAdmin(s.email),
    session: s,
  };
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

/**
 * For every admin page and every admin action, checked on the server each time. Signed out, it
 * sends the visitor to sign in like any members page; anyone but the admin gets "not found", so
 * the panel's existence is not revealed.
 */
export async function requireAdmin(): Promise<Viewer> {
  const v = await requireViewer();
  if (!v.admin) notFound();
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
