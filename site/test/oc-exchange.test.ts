// Sign in with orangecheck (site/server/oc/exchange.ts): a token becomes an Asylon session only when
// ochk.io's keys, the project's rule and the ended-sessions list all allow it, once; an unknown
// did:oc makes a member with no email; the session keeps the token's handle; the token is revoked.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ended, Handle } from "../server/oc/ended.ts";
import { type ExchangeDeps, exchange, type OcSession } from "../server/oc/exchange.ts";

const AUD = "http://localhost:4644";
const DID = `did:oc:${"ab".repeat(16)}`;
const session: OcSession = {
  did_oc: DID,
  jti: "jti-1",
  exp: 2_000_000_000,
  iat: 1_764_000_000,
  rh: "rh-1",
  aud: AUD,
};

/** Fakes for every boundary, recording what was done. */
function world(over: Partial<ExchangeDeps<OcSession>> = {}, members = new Map<string, string>()) {
  const did = {
    spent: [] as string[],
    joined: [] as string[],
    sessions: [] as { memberId: string; handle: Handle }[],
    revoked: [] as string[],
    audit: [] as { action: string; actor: string | null }[],
    logs: [] as string[],
  };
  const deps: ExchangeDeps<OcSession> = {
    audience: AUD,
    check: async () => ({ status: "valid", session }),
    rule: async () => ({ ok: true }),
    ended: async (): Promise<Ended> => "live",
    async spend(jti) {
      if (did.spent.includes(jti)) return false;
      did.spent.push(jti);
      return true;
    },
    async memberByDid(d) {
      const id = members.get(d);
      return id ? { id, from: "signin" } : undefined;
    },
    async join(d) {
      did.joined.push(d);
      const id = `m_new${did.joined.length}`;
      members.set(d, id);
      return { id, created: true };
    },
    async startSession(memberId, handle) {
      did.sessions.push({ memberId, handle });
      return { cookie: `session-for-${memberId}`, sessionId: `s_${did.sessions.length}` };
    },
    async revoke(t) {
      did.revoked.push(t);
      return { ok: true };
    },
    async audit(action, actor) {
      did.audit.push({ action, actor });
    },
    log: (line) => void did.logs.push(line),
    ...over,
  };
  return { deps, did };
}

test("someone whose orangecheck matches no member joins, with no email, and gets a session", async () => {
  const { deps, did } = world();
  const r = await exchange("token-1", deps);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, new_member: true });
  assert.equal(r.status === 200 && r.cookie, "session-for-m_new1");
  assert.deepEqual(did.joined, [DID]);
  // The session keeps the token's revocation handle, bound to this site, never the token.
  assert.deepEqual(did.sessions, [
    { memberId: "m_new1", handle: { rh: "rh-1", aud: AUD, iat: 1_764_000_000 } },
  ]);
  assert.deepEqual(did.spent, ["jti-1"]);
  assert.deepEqual(did.revoked, ["token-1"], "the token is ended once the session replaces it");
  assert.deepEqual(did.audit, [{ action: "auth.joined", actor: "m_new1" }]);
});

test("a member who joined with orangecheck signs in to the same account", async () => {
  const { deps, did } = world({}, new Map([[DID, "m_known"]]));
  const r = await exchange("token-2", deps);
  assert.deepEqual(r.body, { ok: true, new_member: false });
  assert.deepEqual(did.joined, []);
  assert.equal(did.sessions[0]?.memberId, "m_known");
  assert.deepEqual(did.audit, [{ action: "auth.signed_in", actor: "m_known" }]);
});

test("a token starts one session at most", async () => {
  const { deps, did } = world();
  assert.equal((await exchange("token-3", deps)).status, 200);
  const again = await exchange("token-3", deps);
  assert.equal(again.status, 409);
  assert.equal("error" in again.body && again.body.error, "token_spent");
  assert.equal(did.sessions.length, 1);
});

test("a token ochk.io's keys refuse, or made for another site, starts nothing", async () => {
  for (const [check, status, error] of [
    [{ status: "invalid", reason: "audience" }, 401, "audience"],
    [{ status: "invalid" }, 401, "invalid_token"],
    [{ status: "invalid", reason: "no_session_handle" }, 401, "invalid_token"],
    [{ status: "unavailable" }, 503, "key_set_unavailable"],
  ] as const) {
    const { deps, did } = world({ check: async () => check });
    const r = await exchange("token", deps);
    assert.equal(r.status, status);
    assert.equal("error" in r.body && r.body.error, error);
    assert.deepEqual([did.spent, did.sessions, did.joined, did.revoked], [[], [], [], []]);
  }
});

test("the project's rule and the ended-sessions list are kept before anything is spent", async () => {
  const cases: [Partial<ExchangeDeps<OcSession>>, number, string][] = [
    [{ rule: async () => ({ ok: false, status: 403 }) }, 403, "not_allowed"],
    [{ rule: async () => ({ ok: false, status: 503 }) }, 503, "rule_unavailable"],
    [{ ended: async () => "revoked" }, 401, "ended"],
    [{ ended: async () => "unverified" }, 503, "revocations_unavailable"],
  ];
  for (const [over, status, error] of cases) {
    const { deps, did } = world(over);
    const r = await exchange("token", deps);
    assert.equal(r.status, status, error);
    assert.equal("error" in r.body && r.body.error, error);
    assert.deepEqual([did.spent, did.sessions], [[], []], error);
  }
});

test("the ended-sessions list is asked about the whole token, jti and all", async () => {
  const asked: OcSession[] = [];
  const { deps } = world({
    ended: async (s) => {
      asked.push(s);
      return "live";
    },
  });
  await exchange("token", deps);
  assert.equal(asked[0]?.jti, "jti-1");
  assert.equal(asked[0]?.rh, "rh-1");
});

test("a did:oc that Connect made for a member never signs in", async () => {
  const { deps, did } = world({
    memberByDid: async () => ({ id: "m_email", from: "connect" }),
  });
  const r = await exchange("token", deps);
  assert.equal(r.status, 409);
  assert.deepEqual(did.sessions, []);
  assert.deepEqual(did.revoked, ["token"], "spent, so revoked even when refused");
  assert.match(did.logs[0] ?? "", /m_email/);
});

test("a token that could not be revoked is logged, and the sign-in still stands", async () => {
  const { deps, did } = world({ revoke: async () => ({ ok: false }) });
  assert.equal((await exchange("token", deps)).status, 200);
  assert.deepEqual(did.logs, ["orangecheck: a spent sign-in token could not be revoked"]);
  const { deps: d2 } = world({
    revoke: async () => {
      throw new Error("network");
    },
  });
  assert.equal((await exchange("token", d2)).status, 200);
});

test("anything but a token-sized string is refused before ochk.io is asked", async () => {
  let asked = 0;
  for (const t of [undefined, 42, "", "x".repeat(4097), { token: "x" }]) {
    const { deps } = world({
      check: async () => {
        asked++;
        return { status: "valid", session };
      },
    });
    assert.equal((await exchange(t, deps)).status, 400);
  }
  assert.equal(asked, 0);
});
