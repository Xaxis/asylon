import type { Metadata } from "next";
import Link from "next/link";
import { requireViewer } from "@/server/auth/viewer";
import { byDocOrder, signableDocs, signaturesOf, splitHeader } from "@/server/register";

export const metadata: Metadata = { title: "Agreements" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export default async function Agreements() {
  const viewer = await requireViewer();
  const [docs, sigs] = await Promise.all([signableDocs(), signaturesOf(viewer.memberId)]);
  return (
    <>
      <header>
        <p className="label">Agreements</p>
        <h1>What we agree to</h1>
        <p className="lede">
          Each document is plain text with a version and a SHA-256 hash. When you sign, the exact
          statement you agreed to is kept, and a salted hash of it is anchored in Bitcoin with the
          next daily batch.
        </p>
      </header>
      <div className="stack">
        {docs.sort(byDocOrder).map((d) => {
          const sig = sigs.find((s) => s.doc_id === d.id);
          const current = sig?.doc_version === d.version;
          return (
            <article key={d.id} className="panel doc-row">
              <div>
                <h2>
                  <Link href={`/members/agreements/${d.id}`}>{d.title}</Link>
                </h2>
                <p className="muted" style={{ margin: "0.25rem 0 0.5rem" }}>
                  {splitHeader(d.body).summary}
                </p>
                <p className="coord" style={{ margin: 0 }}>
                  v{d.version} · {d.binding ? "binding" : "not binding"} · sha256{" "}
                  {d.sha256.slice(0, 16)}…
                </p>
              </div>
              <div className="doc-state">
                {sig ? (
                  <>
                    <span className="tag defend">
                      {current ? "Signed" : `Signed v${sig.doc_version}`}
                    </span>
                    <span className="muted" style={{ fontSize: "0.8rem" }}>
                      {fmt.format(sig.signed_at)}
                      {sig.key_address ? " · with key" : ""}
                    </span>
                    {!current ? (
                      <>
                        <span className="muted" style={{ fontSize: "0.8rem" }}>
                          Still counts on your path
                        </span>
                        <Link className="btn small" href={`/members/agreements/${d.id}`}>
                          Review v{d.version}
                        </Link>
                      </>
                    ) : null}
                  </>
                ) : (
                  <Link className="btn small" href={`/members/agreements/${d.id}`}>
                    Read and sign
                  </Link>
                )}
              </div>
            </article>
          );
        })}
        {docs.length === 0 ? <p className="muted">No documents are published yet.</p> : null}
      </div>
    </>
  );
}
