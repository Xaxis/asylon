import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { ActionForm } from "@/components/portal/ActionForm";
import { trails } from "@/lib/crumbs";
import { parseAuthorize, preticked, tokenNameFor } from "@/lib/oauth";
import { SCOPE_LABEL, scopesFor } from "@/lib/scopes";
import { DAY_CHOICES, DEFAULT_DAYS, isLive } from "@/lib/tokens";
import { requireViewer } from "@/server/auth/viewer";
import { env } from "@/server/env";
import { clientOf } from "@/server/oauth";
import { listTokens, MAX_TOKENS } from "@/server/tokens";
import { approve, deny } from "./actions";

export const metadata: Metadata = { title: "Approve an app" };
export const dynamic = "force-dynamic";

const POWERS = new Set(["steward", "admin"]);

/** Where the app sends the member back to, in words: a site's host, or their own computer. */
function returnsTo(uri: string): string {
  const u = new URL(uri);
  return u.protocol === "http:" ? `this computer (${u.host})` : u.host;
}

/**
 * The OAuth authorization endpoint (lib/oauth.ts): an app asks to act as the member in Asylon, and
 * the member approves or denies it here, signed in as they always are. The proxy sends a signed-out
 * visitor to sign in and back here with the request.
 */
export default async function Authorize({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await requireViewer();
  const raw = await searchParams;
  const repeated = Object.entries(raw).find(([, v]) => Array.isArray(v));
  const q = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? undefined : v]),
  );
  const parsed = repeated
    ? ({ ok: false, show: `The request gives ${repeated[0]} more than once.` } as const)
    : parseAuthorize(q, clientOf, env().PUBLIC_ORIGIN);
  // A request that cannot go on is never followed on its own: anyone may register an app with any
  // https address, so sending the member there unasked would make this page an open redirector
  // (RFC 9700 4.11.2). When the app and its address are known, the member may take the answer back.
  if (!parsed.ok) {
    const back = "redirect" in parsed ? new URL(parsed.redirect) : null;
    return (
      <>
        <Crumbs trail={trails.authorize} />
        <header>
          <p className="label">Connect</p>
          <h1>This request cannot go on</h1>
        </header>
        <section className="panel stack" data-oauth-refused="">
          <p style={{ margin: 0 }}>
            {back
              ? `The app asked in a way Asylon does not offer. ${back.searchParams.get("error_description") ?? ""}`
              : "show" in parsed
                ? parsed.show
                : ""}
          </p>
          {back ? (
            <p style={{ margin: 0 }}>
              <a href={back.toString()} data-oauth-back="" rel="noreferrer">
                Tell the app, at {returnsTo(back.toString())}
              </a>
            </p>
          ) : null}
          <p className="muted" style={{ margin: 0 }}>
            Nothing was given to anyone.{" "}
            <Link href="/members/account/connect">Connecting an assistant</Link> says how to add
            Asylon to an app.
          </p>
        </section>
      </>
    );
  }

  const req = parsed.req;
  const allowed = scopesFor(viewer);
  const ticked = new Set(preticked(req.asked, allowed));
  const where = returnsTo(req.redirectUri);
  const live = (await listTokens(viewer.memberId)).filter((t) => isLive(t)).length;

  return (
    <>
      <Crumbs trail={trails.authorize} />
      <header>
        <p className="label">Connect</p>
        <h1>Let an app act for you</h1>
        <p className="lede">
          An app asks to use Asylon as you. Approve it and it gets an access token, like one you
          make on your Account page, which you can revoke there at any time.
        </p>
      </header>

      <section className="panel stack" aria-labelledby="who-h" data-oauth-app={req.client.name}>
        <h2 id="who-h">Who is asking</h2>
        <dl className="stack" style={{ margin: 0 }}>
          <div>
            <dt className="label">The app calls itself</dt>
            <dd style={{ margin: 0 }}>
              <strong>{req.client.name}</strong>
            </dd>
          </div>
          <div>
            <dt className="label">Approving sends you to</dt>
            <dd style={{ margin: 0 }} data-oauth-returns={where}>
              <strong>{where}</strong>
            </dd>
          </div>
        </dl>
        <p className="muted" style={{ margin: 0 }}>
          Asylon cannot check an app&apos;s name, only where it sends you. Approve only if you
          started this from that app just now. If you did not, deny it: nothing is given.
        </p>
      </section>

      {live >= MAX_TOKENS ? (
        <section className="panel stack" data-oauth-full="">
          <p style={{ margin: 0 }}>
            You have {MAX_TOKENS} live tokens, the most there can be.{" "}
            <Link href="/members/account">Revoke one on your Account page</Link>, then start again
            from the app.
          </p>
        </section>
      ) : (
        <section className="panel stack" aria-labelledby="give-h">
          <h2 id="give-h">What it may do</h2>
          <ActionForm action={approve} submit="Approve" busy="Approving…">
            <input type="hidden" name="client_id" value={req.clientId} />
            <input type="hidden" name="redirect_uri" value={req.redirectUri} />
            <input type="hidden" name="code_challenge" value={req.challenge} />
            {req.state !== null ? <input type="hidden" name="state" value={req.state} /> : null}
            {req.resource !== null ? (
              <input type="hidden" name="resource" value={req.resource} />
            ) : null}
            <fieldset className="stack" style={{ "--stack": "0.4rem" } as React.CSSProperties}>
              <legend>Scopes</legend>
              {allowed.map((s) => (
                <label key={s} className="check">
                  <input
                    type="checkbox"
                    name="scope"
                    value={s}
                    defaultChecked={s === "read" || ticked.has(s)}
                    disabled={s === "read"}
                  />
                  <span>
                    <strong>{s}</strong>: {SCOPE_LABEL[s]}
                    {s === "read" ? " (always)" : ""}
                    {POWERS.has(s)
                      ? ". Never ticked for you: tick it only if this app should act with that power."
                      : ""}
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="fields">
              <label className="field">
                <span>Its name on your Account page</span>
                <input
                  name="name"
                  required
                  maxLength={60}
                  defaultValue={tokenNameFor(req.client, req.redirectUri)}
                  autoComplete="off"
                />
              </label>
              <label className="field">
                <span>Lasts</span>
                <select name="days" defaultValue={String(DEFAULT_DAYS)}>
                  {DAY_CHOICES.map((d) => (
                    <option key={d} value={d}>
                      {d === 365 ? "A year" : `${d} days`}
                    </option>
                  ))}
                </select>
                <span className="hint">When it ends, the app asks you to sign in again.</span>
              </label>
            </div>
          </ActionForm>
        </section>
      )}

      <section className="panel stack" aria-labelledby="deny-h">
        <h2 id="deny-h">Or deny it</h2>
        <ActionForm action={deny} submit="Deny" busy="Denying…" quiet>
          <input type="hidden" name="client_id" value={req.clientId} />
          <input type="hidden" name="redirect_uri" value={req.redirectUri} />
          <input type="hidden" name="code_challenge" value={req.challenge} />
          {req.state !== null ? <input type="hidden" name="state" value={req.state} /> : null}
          <p className="muted" style={{ margin: 0 }}>
            The app is told you said no, and gets nothing.
          </p>
        </ActionForm>
      </section>
    </>
  );
}
