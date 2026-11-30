/** Stewards: the addresses in OWNER_EMAILS. Anyone may be a member; only stewards administer. */
import { env } from "../env";

export function isSteward(email: string): boolean {
  return env().OWNER_EMAILS.includes(email.toLowerCase());
}
