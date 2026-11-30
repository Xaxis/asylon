import type { Metadata } from "next";
import { ActionForm } from "@/components/portal/ActionForm";
import { listSessions } from "@/server/auth/sessions";
import { requireViewer } from "@/server/auth/viewer";
import { deleteAccount, endOne, endOthers } from "./actions";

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
  const sessions = await listSessions(viewer.memberId);
  return (
    <>
      <header>
        <p className="label">Account</p>
        <h1>Your account</h1>
        <p className="lede">Signed in as {viewer.email}.</p>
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
        {sessions.length > 1 ? (
          <ActionForm
            action={endOthers}
            submit="Sign out everywhere else"
            busy="Signing out…"
            quiet
          />
        ) : null}
      </section>

      <section className="panel stack" aria-labelledby="export">
        <h2 id="export">Your data</h2>
        <p style={{ margin: 0 }}>
          Everything we hold about you, in one file: profile, skills, checklist, pledges, keys,
          signatures, ledger records with their salts, sessions and your audit log.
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
          This deletes your profile, skills, pledges, keys, signatures and sessions now. Your ledger
          entries keep only their hash (so other people&apos;s receipts still verify) and lose their
          content and salt, so nothing about you can be recovered from them. Download your data
          first if you want your receipts.
        </p>
        <ActionForm action={deleteAccount} submit="Delete my account" busy="Deleting…" quiet>
          <label className="field">
            <span>Type your email address to confirm</span>
            <input name="confirm" type="email" autoComplete="off" required />
          </label>
        </ActionForm>
      </section>
    </>
  );
}
