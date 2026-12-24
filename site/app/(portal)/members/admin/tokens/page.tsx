import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { RowForm } from "@/components/portal/RowForm";
import { trails } from "@/lib/crumbs";
import { SCOPE_LABEL, type Scope } from "@/lib/scopes";
import { isLive } from "@/lib/tokens";
import { requireAdmin } from "@/server/auth/viewer";
import { allTokens } from "@/server/tokens";
import styles from "../admin.module.css";
import { revokeAny } from "./actions";

export const metadata: Metadata = { title: "Admin: tokens" };
export const dynamic = "force-dynamic";

const when = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });
const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

const WHY: Record<string, string> = {
  admin: "by you",
  signed_out: "signed out everywhere",
  member: "by the member",
  code_reused: "its sign-in code was used twice",
};

export default async function Tokens() {
  await requireAdmin();
  const list = await allTokens();
  const live = list.filter((t) => isLive(t));
  return (
    <>
      <header>
        <Crumbs trail={trails.admin("/members/admin/tokens")} />
        <h1>Access tokens</h1>
        <p className="lede">
          Every member&apos;s tokens for the MCP server: whose, what each may do and when it was
          last used. Revoking one refuses it at once. Tokens revoked or expired over a month ago are
          not shown.
        </p>
      </header>

      <section className="panel" aria-labelledby="tokens">
        <h2 id="tokens">{list.length ? `${live.length} live of ${list.length}` : "No tokens"}</h2>
        {list.length ? (
          <ul className={styles.rows}>
            {list.map((t) => {
              const on = isLive(t);
              return (
                <li key={t.id} data-token-row={t.name}>
                  <div className={styles.rowMain}>
                    <p className={styles.rowTitle}>{t.name}</p>
                    <p>
                      <Link href={`/members/admin/members/${t.member_id}`}>
                        {t.display_name || "No name yet"}
                      </Link>{" "}
                      <span className={`muted ${styles.wrapAny}`}>
                        {t.email ?? "orangecheck, no email"}
                      </span>
                    </p>
                    <p style={{ fontSize: "0.9rem" }} data-scopes={t.scopes.join(" ")}>
                      {t.scopes.includes("admin") ? (
                        <span className="tag cannot">Acts as the founder</span>
                      ) : t.scopes.includes("steward") ? (
                        <span className="tag soften">Acts as a steward</span>
                      ) : null}{" "}
                      May:{" "}
                      {t.scopes
                        .map((sc) => {
                          const l = SCOPE_LABEL[sc as Scope] ?? sc;
                          return l.charAt(0).toLowerCase() + l.slice(1);
                        })
                        .join("; ")}
                      .
                    </p>
                    <p className="muted" style={{ fontSize: "0.9rem" }}>
                      Made {day.format(t.created_at)} ·{" "}
                      {t.last_used_at ? `last used ${when.format(t.last_used_at)}` : "never used"} ·{" "}
                      {t.revoked_at
                        ? `revoked ${day.format(t.revoked_at)} (${WHY[t.revoked_why ?? ""] ?? ""})`
                        : `${on ? "ends" : "ended"} ${day.format(t.expires_at)}`}
                    </p>
                  </div>
                  <div className={styles.rowAction}>
                    <span className={on ? "tag defend" : "tag"}>
                      {on ? "Live" : t.revoked_at ? "Revoked" : "Expired"}
                    </span>
                    <RowForm action={revokeAny} submit="Revoke" busy="Revoking…" open={on}>
                      <input type="hidden" name="id" value={t.id} />
                      <label className="check">
                        <input type="checkbox" name="confirm" required />
                        <span>Refuse this token from now on</span>
                      </label>
                    </RowForm>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            No one has made a token yet.
          </p>
        )}
      </section>
    </>
  );
}
