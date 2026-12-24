import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/Crumbs";
import { Markdown } from "@/components/Markdown";
import { CopyButton } from "@/components/portal/CopyButton";
import { PathNext } from "@/components/portal/Path";
import { SignForm } from "@/components/portal/SignForm";
import { registerDoc } from "@/lib/agreements";
import { trails } from "@/lib/crumbs";
import { versionNotes } from "@/lib/register";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { getMember } from "@/server/members";
import { latestDoc, signaturesOf, splitHeader } from "@/server/register";
import { signDocument } from "./actions";

export const metadata: Metadata = { title: "Agreement" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function AgreementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ signed?: string }>;
}) {
  const { id } = await params;
  const just = (await searchParams).signed;
  const viewer = await requireViewer();
  const doc = await latestDoc(id);
  if (!doc || doc.kind === "privacy") notFound();
  const [member, sigs, keys] = await Promise.all([
    getMember(viewer.memberId),
    signaturesOf(viewer.memberId),
    pg()<
      { address: string }[]
    >`select address from asylon.keys where member_id = ${viewer.memberId} and revoked_at is null order by verified_at`,
  ]);
  const signed = sigs.find((s) => s.doc_id === doc.id && s.doc_version === doc.version);
  const notes = versionNotes(
    doc.version,
    sigs.filter((s) => s.doc_id === doc.id).map((s) => s.doc_version),
    registerDoc(doc.id)?.version,
  );
  const earlier = sigs.find((s) => s.doc_id === doc.id && s.doc_version === notes.signedEarlier);
  const { summary, body } = splitHeader(doc.body);
  // Minute precision: the statement must be identical in the wallet and on the server.
  const at = `${new Date().toISOString().slice(0, 16)}Z`;
  return (
    <>
      <header>
        <Crumbs trail={trails.agreement(doc)} />
        <h1>{doc.title}</h1>
        <p className="lede">{summary}</p>
        {notes.draftAhead ? (
          <p className="muted" style={{ marginTop: "0.75rem" }}>
            Version {notes.draftAhead} is out for discussion on the{" "}
            <Link href={doc.id === "charter" ? "/charter" : `/charter/${doc.id}`}>public page</Link>
            , and is not open for signing yet: it opens here once the founder enters it in the
            Register. You can sign version {doc.version} now. A signature on any version counts on
            your path.
          </p>
        ) : null}
      </header>
      <div className="hash-line">
        <span className="label">Version {doc.version} · SHA-256</span>
        <code className="mono-break">{doc.sha256}</code>
        <CopyButton text={doc.sha256} label="Copy hash" />
        <a href="#sign">{signed ? "Your signature" : "Go to signing"}</a>
      </div>
      {/* The whole text in the page, read before the signature that follows it: a box that scrolls
          on its own hid most of it, and on a phone trapped the finger that scrolled the page. */}
      <section className="document" aria-label={`${doc.title}, full text`}>
        <Markdown source={body} references={false} />
      </section>
      {signed ? (
        <section className="panel stack" id="sign">
          {just ? (
            <p role="status" className="form-ok" style={{ fontSize: "1rem" }}>
              {just === "promoted"
                ? "Signed. You are now a correspondent: the directory and calls are open to you."
                : "Signed. Your receipt will be anchored in Bitcoin with tonight's batch."}
            </p>
          ) : null}
          <h2>You signed this version</h2>
          <p style={{ margin: 0 }}>
            On {fmt.format(signed.signed_at)} UTC
            {signed.key_address ? (
              <>
                , also with the key <span className="mono-break">{signed.key_address}</span>
              </>
            ) : null}
            .
          </p>
          <pre className="statement">{signed.statement}</pre>
          <p style={{ margin: 0 }}>
            <Link href="/members/receipts">See its ledger receipt</Link>
          </p>
        </section>
      ) : (
        <>
          {earlier ? (
            <p className="panel" style={{ margin: 0 }}>
              You signed version {earlier.doc_version} on {fmt.format(earlier.signed_at)} UTC. That
              signature still counts on your path to join. You are invited to sign version{" "}
              {doc.version} too, to say you endorse it as well.
            </p>
          ) : null}
          <SignForm
            action={signDocument}
            doc={{ id: doc.id, version: doc.version, title: doc.title, sha256: doc.sha256 }}
            memberId={viewer.memberId}
            defaultName={member.display_name}
            at={at}
            keys={keys.map((k) => k.address)}
          />
        </>
      )}
      <PathNext here={`/members/agreements/${doc.id}`} />
    </>
  );
}
