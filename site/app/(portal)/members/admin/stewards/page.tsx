import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { ActionForm } from "@/components/portal/ActionForm";
import { RowForm } from "@/components/portal/RowForm";
import { trails } from "@/lib/crumbs";
import { appointments } from "@/server/auth/stewards";
import { requireAdmin } from "@/server/auth/viewer";
import { env } from "@/server/env";
import styles from "../admin.module.css";
import { appoint, remove } from "./actions";

export const metadata: Metadata = { title: "Admin: appoint stewards" };
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export default async function Stewards() {
  const admin = await requireAdmin();
  const list = await appointments();
  const settings = env().OWNER_EMAILS.filter((e) => e !== admin.email);
  return (
    <>
      <header>
        <Crumbs trail={trails.admin("/members/admin/stewards")} />
        <h1>Appoint stewards</h1>
        <p className="lede">
          Stewards decide applications, record calls and visits, move members between stages, post
          notices and answer members in Messages. To do it they see every member&apos;s record,
          address and conversation with the stewards. Until the co-operative elects them, you
          appoint and remove them here; each change is written to the audit log and to the ledger.
        </p>
      </header>

      <ActionForm action={appoint} submit="Appoint" busy="Appointing…" className="panel stack">
        <h2>Appoint a steward</h2>
        <p className="muted" style={{ margin: 0 }}>
          The address must belong to a member: someone who has signed in at least once. A member who
          joined with orangecheck and gave no address is appointed from their record in{" "}
          <Link href="/members/admin/members">Members</Link>.
        </p>
        <div className="fields">
          <label className="field">
            <span>Member&apos;s email</span>
            <input name="email" type="email" autoComplete="off" required />
          </label>
          <label className="field">
            <span>Note, for the record</span>
            <input name="note" maxLength={500} required />
          </label>
        </div>
      </ActionForm>

      <section className="panel" aria-labelledby="appointed">
        <h2 id="appointed">Appointed</h2>
        {list.length ? (
          <ul className={styles.rows}>
            {list.map((a) => (
              <li key={a.id} data-steward={a.email}>
                <div className={styles.rowMain}>
                  <p className={styles.rowTitle}>
                    <Link href={`/members/admin/members/${a.member_id}`}>
                      {a.display_name || "No name yet"}
                    </Link>
                  </p>
                  <p className={`muted ${styles.wrapAny}`}>{a.email}</p>
                  <p className="muted" style={{ fontSize: "0.9rem" }}>
                    Appointed {day.format(a.appointed_at)}: {a.note}
                  </p>
                  {a.removed_at ? (
                    <p className="muted" style={{ fontSize: "0.9rem" }}>
                      Removed {day.format(a.removed_at)}: {a.removal_note}
                    </p>
                  ) : null}
                </div>
                <div className={styles.rowAction}>
                  {a.removed_at ? (
                    <span className="tag">Past steward</span>
                  ) : (
                    <span className="tag defend">Steward</span>
                  )}
                  <RowForm
                    action={remove}
                    submit="Remove"
                    busy="Removing…"
                    open={a.removed_at === null}
                  >
                    <input type="hidden" name="member_id" value={a.member_id} />
                    <label className="field">
                      <span>Why, for the record</span>
                      <input name="note" maxLength={500} required />
                    </label>
                    <label className="check">
                      <input type="checkbox" name="confirm" required />
                      <span>End their steward&apos;s role</span>
                    </label>
                  </RowForm>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            No one has been appointed yet.
          </p>
        )}
      </section>

      <section className="panel stack" aria-labelledby="settings">
        <h2 id="settings">By the site&apos;s settings</h2>
        <p style={{ margin: 0 }}>You are a steward as the admin.</p>
        {settings.length ? (
          <p style={{ margin: 0 }}>
            Also stewards, by the site&apos;s OWNER_EMAILS setting, which changes only there:{" "}
            <span className={styles.wrapAny}>{settings.join(", ")}</span>.
          </p>
        ) : null}
      </section>
    </>
  );
}
