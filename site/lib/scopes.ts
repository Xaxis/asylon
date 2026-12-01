/**
 * What an access token may do, capped by its member's role. Anyone signed in may hold read and
 * propose; stewards also steward; the admin (the founder) also admin. The cap is applied when a
 * token is made and again on every use, so a steward who is removed loses the steward scope at
 * once, whatever their tokens say. Pure: shared by the Account page, the admin panel, /api/mcp and
 * the tests.
 */

export const SCOPES = ["read", "propose", "steward", "admin"] as const;
export type Scope = (typeof SCOPES)[number];

export interface Role {
  steward: boolean;
  admin: boolean;
}

export const SCOPE_LABEL: Record<Scope, string> = {
  read: "Read the research, the ranking, the plan and the sources",
  propose: "Propose places, list and withdraw your own proposals",
  steward: "Read every proposal",
  admin: "Feature places on the site, hand them to research, read the audit log",
};

export const isScope = (s: string): s is Scope => (SCOPES as readonly string[]).includes(s);

/** Every scope a member in this role may hold. The admin is always a steward too. */
export function scopesFor(role: Role): Scope[] {
  return SCOPES.filter(
    (s) =>
      s === "read" ||
      s === "propose" ||
      (s === "steward" && (role.steward || role.admin)) ||
      (s === "admin" && role.admin),
  );
}

/**
 * The scopes a token gets: what was asked for, less what the role may not hold, in SCOPES order.
 * Read is always included: every tool that reads is public anyway.
 */
export function capScopes(requested: readonly string[], role: Role): Scope[] {
  const allowed = new Set(scopesFor(role));
  const asked = new Set(["read", ...requested]);
  return SCOPES.filter((s) => asked.has(s) && allowed.has(s));
}
