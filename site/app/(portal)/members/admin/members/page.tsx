import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { ActionForm } from "@/components/portal/ActionForm";
import { TableScroll } from "@/components/TableScroll";
import { trails } from "@/lib/crumbs";
import { stageOf } from "@/lib/stages";
import { members } from "@/server/admin";
import { requireAdmin } from "@/server/auth/viewer";
import styles from "../admin.module.css";
import { clearLimits } from "./actions";

export const metadata: Metadata = { title: "Admin: members" };
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export default async function Members({
  searchParams,
}: {
  searchParams: Promise<{ erased?: string | string[] }>;
}) {
  await requireAdmin();
  const [list, { erased }] = await Promise.all([members(), searchParams]);
  return (
    <>
      <header>
        <Crumbs trail={trails.admin("/members/admin/members")} />
        <h1>Members</h1>
        <p className="lede">
          Each member&apos;s whole record, and the few things only the admin can do for them.
        </p>
        {erased === "1" ? (
          <p className="form-ok" role="status" style={{ marginTop: "0.75rem" }}>
            Erased. Their ledger entries keep only their hashes.
          </p>
        ) : null}
      </header>

      <TableScroll label="Members table" className="panel" style={{ padding: 0 }}>
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col">Stage</th>
              <th scope="col">Joined</th>
              <th scope="col" className="r">
                Sessions
              </th>
            </tr>
          </thead>
          <tbody>
            {list.map((m) => (
              <tr key={m.id}>
                <td>
                  <Link href={`/members/admin/members/${m.id}`}>
                    {m.display_name || "No name yet"}
                  </Link>
                  <br />
                  <span className={`muted ${styles.wrapAny}`} style={{ fontSize: "0.85rem" }}>
                    {m.email ?? "orangecheck, no email"}
                  </span>
                </td>
                <td>{stageOf(m.stage).label}</td>
                <td>{day.format(m.created_at)}</td>
                <td className="num r">{m.sessions}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>

      <ActionForm
        action={clearLimits}
        submit="Clear sign-in limits"
        busy="Clearing…"
        quiet
        className="panel stack"
      >
        <h2>Someone locked out of signing in</h2>
        <p className="muted" style={{ margin: 0 }}>
          After too many codes or wrong guesses, an address waits up to a day. This ends the waits
          counted against one address, from every browser and network. It need not be a member yet.
        </p>
        <label className="field">
          <span>Their email</span>
          <input name="email" type="email" autoComplete="off" required />
        </label>
      </ActionForm>
    </>
  );
}
