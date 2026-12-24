import type { Metadata } from "next";
import Link from "next/link";
import { asStage } from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import { STAGE_IDS } from "@/lib/stages";
import { requireViewer } from "@/server/auth/viewer";
import { getMember } from "@/server/members";
import { byDocOrder, signableDocs, signaturesOf, splitHeader } from "@/server/register";

export const metadata: Metadata = { title: "Agreements" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

/** Each document a step of the path asks a member to sign, with the stage that step belongs to. */
function stepsByDoc() {
  const out = new Map<string, { stage: string; next: string }>();
  for (const step of pathway().stages)
    for (const q of step.quests)
      if (q.evidence.kind === "signed")
        out.set(q.evidence.doc, { stage: step.stage, next: step.next });
  return out;
}
const rank = (stage: string) => STAGE_IDS.indexOf(stage as (typeof STAGE_IDS)[number]);

export default async function Agreements() {
  const viewer = await requireViewer();
  const [docs, sigs, member] = await Promise.all([
    signableDocs(),
    signaturesOf(viewer.memberId),
    getMember(viewer.memberId),
  ]);
  const steps = stepsByDoc();
  return (
    <>
      <header>
        <p className="label">Agreements</p>
        <h1>What we agree to</h1>
        <p className="lede">
          Each document is plain text with a version and a SHA-256 hash. When you sign, the exact
          statement you agreed to is kept, and a salted hash of it is anchored in Bitcoin with the
          next daily batch. Read any of them now; sign each when it is your step. A signature stays
          on the ledger once made.
        </p>
      </header>
      <div className="stack">
        {docs.sort(byDocOrder).map((d) => {
          const sig = sigs.find((s) => s.doc_id === d.id);
          const current = sig?.doc_version === d.version;
          const step = steps.get(d.id);
          // A step of this stage or one already passed is the member's to sign; a later one is to read.
          const now = step?.stage === member.stage;
          const yours = step ? rank(step.stage) <= rank(member.stage) : false;
          return (
            <article key={d.id} className="panel doc-row">
              <div>
                <h2>
                  <Link href={`/members/agreements/${d.id}`}>{d.title}</Link>
                </h2>
                <p className="muted" style={{ margin: "0.25rem 0 0.5rem" }}>
                  {splitHeader(d.body).summary}
                </p>
                {!sig ? (
                  <p style={{ margin: "0 0 0.35rem", fontSize: "0.9rem" }} data-step={d.id}>
                    {now ? (
                      <span className="tag defend">Your step now</span>
                    ) : step ? (
                      <span className="muted">A step toward becoming {asStage(step.next)}</span>
                    ) : (
                      <span className="muted">Not a step on the path to join</span>
                    )}
                  </p>
                ) : null}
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
                  <Link
                    className={yours ? "btn small" : "btn small quiet"}
                    href={`/members/agreements/${d.id}`}
                  >
                    {yours ? "Read and sign" : "Read"}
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
