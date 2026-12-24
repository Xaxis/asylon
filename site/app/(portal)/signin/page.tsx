import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getViewer } from "@/server/auth/viewer";
import { oc } from "@/server/oc/site";
import { OcSignIn } from "./OcSignIn";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

function safeNext(next: string | string[] | undefined): string {
  const n = Array.isArray(next) ? next[0] : next;
  // Only same-origin paths under the portal: never "//evil.com" or "https://...".
  return n?.startsWith("/members") && !n.startsWith("//") && !n.includes("\\") ? n : "/members";
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);
  // Each is off, and nothing about it shows, until its keys exist (server/oc/config.ts).
  const { signIn, connect } = oc();
  return (
    <section className="section signin-page">
      {/* On a phone the form follows the heading, before the notes, so the email field is on the
          first screen; on a wide screen the notes sit under the heading, beside the form. */}
      <div className="wrap grid split signin-grid">
        <div className="stack signin-head" style={{ "--stack": "1.25rem" } as React.CSSProperties}>
          <p className="eyebrow">Members</p>
          <h1 style={{ fontSize: "clamp(2.2rem, 1.6rem + 2.4vw, 3.4rem)" }}>A quiet door in.</h1>
          <p className="lede">
            Membership starts as correspondence: a profile, the skills you bring, your own Phase 0
            progress, and indications of what you might commit. Nothing here moves money.
          </p>
        </div>
        <div className="signin-form">
          <SignInForm next={next}>
            {signIn ? <OcSignIn popupOrigin={signIn.meOrigin} next={next} /> : null}
          </SignInForm>
        </div>
        <ul
          className="muted signin-notes"
          style={{ paddingLeft: "1.1rem", margin: 0, display: "grid", gap: "0.4rem" }}
        >
          <li>
            We store your email and what you choose to tell us. No ads and no tracking across sites;
            sign-in and the portal are never counted.
          </li>
          <li>
            Agreements you sign are hashed and anchored in Bitcoin, so neither side can quietly
            rewrite them.
          </li>
          {connect ? (
            <li>
              An account opened with your email also gets an orangecheck identity at ochk.io.
              orangecheck is sent an opaque member id, never your email.
            </li>
          ) : null}
          <li>You can download everything about you, and leave, at any time.</li>
        </ul>
      </div>
    </section>
  );
}
