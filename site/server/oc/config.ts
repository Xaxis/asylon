// What of orangecheck is switched on, read from the environment. Nothing is on until its keys
// exist, and nothing a member can see changes until then.
//
// - Provisioning (OC Connect) needs OC_CONNECT_KEY.
// - Sign in with orangecheck needs the project's OC_PROJECT_KEY and OC_SIGNING_SECRET.
// - The ended-sessions check needs both of those and OC_DOMAIN_VERIFIED=1, set once ochk.io serves
//   the list for this origin: the verified domain in production, or the development origin declared
//   on a test project. Without it every orangecheck session would read "unverified".
//
// The hosts are configuration, each with exactly two allowed values, production's and the test
// stack's, so a typo can never send a key anywhere else:
// - OC_ORIGIN (ochk.io): Connect, the issuer of sign-in tokens and its public keys, token revoking.
// - OC_ME_ORIGIN (me.ochk.io): the sign-in popup, the ended-sessions list, the project's sign-in rule.
//
// The production Connect app is used only by the production deployment (VERCEL_ENV=production) and
// by an explicit run of scripts/oc-backfill.ts. A dev server reads the same .env, and every test run
// would otherwise make an orangecheck identity on the live app for each test account.
//
// Plain Node runs this file too (its test, the backfill script), so it has no "server-only" and no
// path aliases.

export const LIVE_ORIGIN = "https://ochk.io";
export const TEST_ORIGIN = "https://oc-www-test.vercel.app";
export const LIVE_ME_ORIGIN = "https://me.ochk.io";
export const TEST_ME_ORIGIN = "https://oc-me-test.vercel.app";

const ORIGINS = [LIVE_ORIGIN, TEST_ORIGIN] as const;
const ME_ORIGINS = [LIVE_ME_ORIGIN, TEST_ME_ORIGIN] as const;

export type OcOrigin = (typeof ORIGINS)[number];
export type OcMeOrigin = (typeof ME_ORIGINS)[number];

export interface Connect {
  key: string;
  origin: OcOrigin;
}

export interface SignIn {
  projectKey: string;
  signingSecret: string;
  /** Issuer of the tokens, whose public keys check them, and where a spent token is revoked. */
  issuer: OcOrigin;
  /** Where the popup opens, and the integrator API. */
  meOrigin: OcMeOrigin;
  /** Whether the ended-sessions list is read for this origin. */
  endedSessions: boolean;
}

export interface OcConfig {
  connect: Connect | null;
  signIn: SignIn | null;
}

type Env = Record<string, string | undefined>;

const value = (env: Env, name: string): string | undefined => env[name]?.trim() || undefined;

function oneOf<T extends string>(env: Env, name: string, allowed: readonly T[]): T {
  const v = value(env, name) ?? allowed[0];
  if (!(allowed as readonly string[]).includes(v as string)) {
    // The value is not a secret, but it is not echoed either: the allowed ones say enough.
    throw new Error(`${name} must be one of ${allowed.join(", ")}`);
  }
  return v as T;
}

/**
 * The orangecheck settings. `liveConnect` says whether this process may use the production Connect
 * app; by default only the production deployment may.
 */
export function ocConfig(
  env: Env,
  { liveConnect = env.VERCEL_ENV === "production" }: { liveConnect?: boolean } = {},
): OcConfig {
  const origin = oneOf(env, "OC_ORIGIN", ORIGINS);
  const meOrigin = oneOf(env, "OC_ME_ORIGIN", ME_ORIGINS);
  const key = value(env, "OC_CONNECT_KEY");
  const projectKey = value(env, "OC_PROJECT_KEY");
  const signingSecret = value(env, "OC_SIGNING_SECRET");
  const connect = key && (origin !== LIVE_ORIGIN || liveConnect) ? { key, origin } : null;
  const signIn =
    projectKey && signingSecret
      ? {
          projectKey,
          signingSecret,
          issuer: origin,
          meOrigin,
          endedSessions: value(env, "OC_DOMAIN_VERIFIED") === "1",
        }
      : null;
  return { connect, signIn };
}
