import type { Metadata } from "next";
import { Crumbs } from "@/components/Crumbs";
import { RowForm } from "@/components/portal/RowForm";
import { trails } from "@/lib/crumbs";
import { register } from "@/server/admin";
import { requireAdmin } from "@/server/auth/viewer";
import styles from "../admin.module.css";
import { publishDocument } from "./actions";

export const metadata: Metadata = { title: "Admin: documents" };
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

type Doc = Awaited<ReturnType<typeof register>>[number];

function Rows({ docs }: { docs: Doc[] }) {
  return (
    <ul className={styles.rows}>
      {docs.map((d) => (
        <li key={d.file} data-doc={`${d.id}@${d.version}`}>
          <div className={styles.rowMain}>
            <p className={styles.rowTitle}>
              {d.title}{" "}
              <span className="muted">
                ({d.id} v{d.version})
              </span>
            </p>
            <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
              <code className={styles.wrapAny}>{d.file}</code> · SHA-256{" "}
              <code>{d.sha256.slice(0, 12)}…</code>
            </p>
            {d.state === "unpublished" ? (
              <p style={{ margin: "0.35rem 0 0" }} data-effect>
                {d.effect}
              </p>
            ) : null}
            {d.state === "changed" ? (
              <p className="form-error">
                Published {day.format(d.at)} with hash {d.published.slice(0, 12)}…, but the file has
                changed since. Restore the file and publish the change as a new version.
              </p>
            ) : null}
          </div>
          <div className={styles.rowAction}>
            {d.state === "published" ? (
              <span className="tag defend">Published {day.format(d.at)}</span>
            ) : d.state === "changed" ? (
              <span className="tag cannot">Changed after publishing</span>
            ) : (
              <span className="tag soften">Not published</span>
            )}
            <RowForm
              action={publishDocument}
              submit={`Publish v${d.version}`}
              busy="Publishing…"
              open={d.state === "unpublished"}
            >
              <input type="hidden" name="id" value={d.id} />
              <input type="hidden" name="version" value={d.version} />
              <label className="check">
                <input type="checkbox" name="final" required />
                <span>This text is final</span>
              </label>
            </RowForm>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function Documents() {
  await requireAdmin();
  const docs = await register();
  // What waits on the founder first (a changed file, then each version not yet published), the
  // newest version of each document first; then the record, so old versions sit below the rest.
  const newest = (a: Doc, b: Doc) => a.id.localeCompare(b.id) || b.version - a.version;
  const changed = docs.filter((d) => d.state === "changed").sort(newest);
  const waiting = docs.filter((d) => d.state === "unpublished").sort(newest);
  const published = docs.filter((d) => d.state === "published").sort(newest);
  return (
    <>
      <header>
        <Crumbs trail={trails.admin("/members/admin/documents")} />
        <h1>Documents</h1>
        <p className="lede">
          Every version in the repository&apos;s agreements/ folder, and whether members can read
          and sign it yet. A published version never changes: its hash is recorded on the ledger,
          and a change is a new version.
        </p>
      </header>

      <section className="panel stack" aria-labelledby="register">
        <h2 id="register">The Register</h2>
        <p className="muted" style={{ margin: 0 }} data-waiting={waiting.length}>
          {waiting.length
            ? `Not published yet: ${waiting.map((d) => `${d.id} v${d.version}`).join(", ")}. They come first, each with what publishing it would change. Publishing cannot be undone.`
            : "Every version in agreements/ is published."}
        </p>
        {/* One list, so a row keeps its confirmation when publishing moves it down among the rest. */}
        <Rows docs={[...changed, ...waiting, ...published]} />
      </section>
    </>
  );
}
