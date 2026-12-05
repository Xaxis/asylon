import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/portal/ActionForm";
import { scopesFor } from "@/lib/scopes";
import { DAY_CHOICES, isLive } from "@/lib/tokens";
import { listSessions } from "@/server/auth/sessions";
import { requireViewer } from "@/server/auth/viewer";
import { env } from "@/server/env";
import { getMember } from "@/server/members";
import { LINK_FRESH_MS, oc } from "@/server/oc/site";
import { listTokens } from "@/server/tokens";
import {
  claimOc,
  deleteAccount,
  endOne,
  endOthers,
  endToken,
  makeToken,
  signInAgain,
  unlinkAction,
} from "./actions";
import { LinkOc } from "./LinkOc";
import { TokenForm } from "./TokenForm";

export const metadata: Metadata = { title: "Account" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

function browser(ua: string | null): string {
  if (!ua) return "Unknown browser";
  const name = /Firefox\//.test(ua)
    ? "Firefox"
    : /Edg\//.test(ua)
      ? "Edge"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : "A browser";
  const os = /iPhone|iPad/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Mac OS X/.test(ua)
        ? "macOS"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${name} on ${os}` : name;
}

export default async function Account() {
  const viewer = await requireViewer();
  const [sessions, tokens, member] = await Promise.all([
    listSessions(viewer.memberId),
    listTokens(viewer.memberId),
    getMember(viewer.memberId),
  ]);
  const did = member.did_oc_from === "signin" ? member.did_oc : null;
  const signIn = oc().signIn;
  // Linking needs an email sign-in from the last ten minutes (the route checks it again).
  const fresh =
    !viewer.session.oc && Date.now() - viewer.session.createdAt.getTime() <= LINK_FRESH_MS;
  const liveTokens = tokens.filter((t) => isLive(t)).length;
  const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
  return (
    <>
      <header>
        <p className="label">Account</p>
        <h1>Your account</h1>
        {viewer.email ? (
          <p className="lede">Signed in as {viewer.email}.</p>
        ) : (
          <p className="lede">
            Signed in with orangecheck, as <code style={{ overflowWrap: "anywhere" }}>{did}</code>.
            You gave no email address, so Asylon sends you no mail: decisions and notices wait for
            you here.
          </p>
        )}
      </header>

      <section className="panel stack" aria-labelledby="sessions">
        <h2 id="sessions">Where you are signed in</h2>
        <ul className="session-list">
          {sessions.map((s) => (
            <li key={s.id}>
              <div>
                <strong>{browser(s.userAgent)}</strong>
                {s.id === viewer.session.id ? (
                  <span className="tag defend" style={{ marginLeft: "0.5rem" }}>
                    This browser
                  </span>
                ) : null}
                <p className="muted" style={{ margin: "0.15rem 0 0", fontSize: "0.85rem" }}>
                  Last active {fmt.format(s.seenAt)}
                  {s.ipPrefix ? ` · from ${s.ipPrefix}` : ""} · signed in {fmt.format(s.createdAt)}
                </p>
              </div>
              {s.id !== viewer.session.id ? (
                <ActionForm
                  action={endOne}
                  submit="Sign out"
                  busy="…"
                  quiet
                  className="inline-form"
                >
                  <input type="hidden" name="id" value={s.id} />
                </ActionForm>
              ) : null}
            </li>
          ))}
        </ul>
        {sessions.length > 1 || liveTokens ? (
          <ActionForm
            action={endOthers}
            submit="Sign out everywhere else"
            busy="Signing out…"
            quiet
          >
            {liveTokens ? (
              <p className="muted" style={{ margin: 0 }}>
                This also revokes your access tokens.
              </p>
            ) : null}
          </ActionForm>
        ) : null}
      </section>

      <section className="panel stack" aria-labelledby="tokens">
        <h2 id="tokens">Access tokens</h2>
        <p style={{ margin: 0 }}>
          A token lets your own assistant, such as Claude Code or Claude Desktop, read Asylon&apos;s
          research and act for you through its MCP server, within the scopes you give it.{" "}
          <Link href="/members/account/connect">How to connect, and every tool</Link>.
        </p>
        <TokenForm
          action={makeToken}
          allowed={scopesFor(viewer)}
          days={DAY_CHOICES}
          origin={env().PUBLIC_ORIGIN}
        />
        {tokens.length ? (
          <ul className="session-list">
            {tokens.map((t) => {
              const live = isLive(t);
              return (
                <li key={t.id} data-token-row={t.name}>
                  <div>
                    <strong>{t.name}</strong>{" "}
                    <span className={live ? "tag defend" : "tag"} style={{ marginLeft: "0.25rem" }}>
                      {live ? "Live" : t.revoked_at ? "Revoked" : "Expired"}
                    </span>
                    <p className="muted" style={{ margin: "0.15rem 0 0", fontSize: "0.85rem" }}>
                      {t.scopes.join(", ")} · made {day.format(t.created_at)} ·{" "}
                      {t.last_used_at ? `last used ${fmt.format(t.last_used_at)}` : "never used"} ·{" "}
                      {t.revoked_at
                        ? `revoked ${day.format(t.revoked_at)}${t.revoked_why === "code_reused" ? ", because its sign-in code was used twice" : ""}`
                        : `${live ? "ends" : "ended"} ${day.format(t.expires_at)}`}
                    </p>
                  </div>
                  {live ? (
                    <ActionForm
                      action={endToken}
                      submit="Revoke"
                      busy="…"
                      quiet
                      className="inline-form"
                    >
                      <input type="hidden" name="id" value={t.id} />
                    </ActionForm>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>

      {viewer.email && (member.did_oc_from === "connect" || signIn) ? (
        <section className="panel stack" aria-labelledby="orangecheck">
          <h2 id="orangecheck">Your orangecheck account</h2>
          {member.did_oc_from === "connect" ? (
            <>
              <p style={{ margin: 0 }}>
                When you joined, orangecheck (ochk.io) made you an account,{" "}
                <code style={{ overflowWrap: "anywhere" }}>{member.did_oc}</code>. From us it knows
                only an opaque member number, never your email address or name, and until you claim
                it nobody can sign in to it.
              </p>
              <p style={{ margin: 0 }}>
                Claim it to make it yours on ochk.app. The button makes a link that works once, for
                15 minutes, and takes you there. Claiming joins it into an orangecheck account of
                your own, which stays yours if you leave Asylon.
              </p>
              <ActionForm
                action={claimOc}
                submit="Claim it on ochk.app"
                busy="Making the link…"
                quiet
              />
            </>
          ) : null}
          {signIn ? (
            <div
              className="stack"
              style={{ marginTop: member.did_oc_from === "connect" ? "1.25rem" : 0 }}
            >
              <h3 id="oc-link" style={{ margin: 0 }}>
                Signing in with orangecheck
              </h3>
              {member.did_oc_linked ? (
                <>
                  <p style={{ margin: 0 }}>
                    Linked: <code style={{ overflowWrap: "anywhere" }}>{member.did_oc_linked}</code>
                    . Signing in here with orangecheck reaches this account, as your email does.
                  </p>
                  <ActionForm action={unlinkAction} submit="Unlink" busy="Unlinking…" quiet>
                    <p className="muted" style={{ margin: 0 }}>
                      Unlinking signs out every session that began with orangecheck.
                    </p>
                  </ActionForm>
                </>
              ) : (
                <>
                  <p style={{ margin: 0 }}>
                    Link the orangecheck account you sign in with, and signing in here with
                    orangecheck reaches this account.
                    {member.did_oc_from === "connect"
                      ? " If you claimed the account above, link the account you joined it into."
                      : ""}{" "}
                    Without a link, signing in with orangecheck opens a separate Asylon account.
                  </p>
                  {fresh ? (
                    <LinkOc popupOrigin={signIn.meOrigin} />
                  ) : (
                    <ActionForm
                      action={signInAgain}
                      submit="Sign in again to link"
                      busy="Signing out…"
                      quiet
                    >
                      <p className="muted" style={{ margin: 0 }}>
                        Linking needs a sign-in with your email code from the last 10 minutes.
                      </p>
                    </ActionForm>
                  )}
                </>
              )}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="panel stack" aria-labelledby="export">
        <h2 id="export">Your data</h2>
        <p style={{ margin: 0 }}>
          Everything we hold about you, in one file: profile, skills, checklist, applications,
          pledges, keys, signatures, ledger records with their salts, ballots, the proposals you
          brought and your answers, the spends and parcel checks you recorded, your entries in the
          exchange, refresh reminders, sessions, access tokens, the places you proposed and your
          audit log.
        </p>
        <p style={{ margin: 0 }}>
          <a className="btn quiet" href="/members/account/export" download>
            Download my data
          </a>
        </p>
      </section>

      <section className="panel stack danger" aria-labelledby="delete">
        <h2 id="delete">Delete your account</h2>
        <p style={{ margin: 0 }}>
          This deletes your profile, skills, applications, pledges, keys, signatures, ballots,
          answers to proposals, refresh reminders, sessions, access tokens and the places you
          proposed that were never featured now. A place the founder featured stays on the site
          without your name, as the form said it would. What you did with the circle stays with it,
          no longer linked to you: a proposal you brought, a spend or parcel check you recorded, and
          your entries in the exchange, since the other member&apos;s balance rests on them. A count
          already published keeps its fingerprints, which never named you. Your ledger entries keep
          only their hash (so other people&apos;s receipts still verify) and lose their content and
          salt, so nothing about you can be recovered from them. Download your data first if you
          want your receipts.
          {member.did_oc_from === "connect"
            ? " We also ask orangecheck to delete the account it made for you, unless you have claimed it."
            : ""}
        </p>
        <ActionForm action={deleteAccount} submit="Delete my account" busy="Deleting…" quiet>
          {viewer.email ? (
            <label className="field">
              <span>Type your email address to confirm</span>
              <input name="confirm" type="email" autoComplete="off" required />
            </label>
          ) : (
            <label className="field">
              <span>Type the word delete to confirm</span>
              <input name="confirm" type="text" autoComplete="off" required />
            </label>
          )}
        </ActionForm>
      </section>
    </>
  );
}
