import type { Metadata } from "next";
import Link from "next/link";
import { requireViewer } from "@/server/auth/viewer";

export const metadata: Metadata = { title: "Welcome" };
export const dynamic = "force-dynamic";

export default async function Welcome() {
  await requireViewer();
  return (
    <>
      <header>
        <p className="label">Welcome</p>
        <h1>You&apos;re in. Here is how this works.</h1>
        <p className="lede">
          Asylon is a plan for a village, and the people who might build it. Today it is research
          and correspondence. Nothing here asks you for money.
        </p>
      </header>
      <section className="panel stack">
        <h2>Three things to know</h2>
        <ol className="stack" style={{ paddingLeft: "1.2rem", margin: 0 }}>
          <li>
            <strong>Commitments are indications, not payments.</strong> Pledges you record are
            non-binding until there is a legal entity, land, and a membership agreement you choose
            to sign. The portal never moves money.
          </li>
          <li>
            <strong>Your records are anchored in Bitcoin.</strong> When you sign an agreement or
            record a pledge, a salted hash of it joins a daily batch whose root is timestamped on
            the Bitcoin blockchain. Your receipt proves it, without trusting us, and reveals nothing
            to anyone you do not show it to.
          </li>
          <li>
            <strong>You can leave at any time.</strong> Download everything we hold about you, or
            delete your account, from the Account page.
          </li>
        </ol>
      </section>
      <p>
        <Link className="btn" href="/members/profile">
          Start with your profile
        </Link>{" "}
        <Link className="btn quiet" href="/members">
          Go to the overview
        </Link>
      </p>
    </>
  );
}
