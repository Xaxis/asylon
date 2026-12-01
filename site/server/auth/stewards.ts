/**
 * Who administers. Anyone may be a member. Stewards move members along the pathway and post
 * notices: the addresses in OWNER_EMAILS, and the admin. The admin is the founder alone
 * (ADMIN_EMAIL), above the stewards and separate from them: stewards are elected and change.
 */
import { env } from "../env";

export function isAdmin(email: string): boolean {
  const admin = env().ADMIN_EMAIL;
  return admin !== undefined && email.toLowerCase() === admin;
}

export function isSteward(email: string): boolean {
  return env().OWNER_EMAILS.includes(email.toLowerCase()) || isAdmin(email);
}
