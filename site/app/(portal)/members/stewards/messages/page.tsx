import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/Crumbs";
import { trails } from "@/lib/crumbs";
import { stageOf } from "@/lib/stages";
import { requireSteward } from "@/server/auth/viewer";
import { conversations, open } from "@/server/messages";

export const metadata: Metadata = { title: "Messages" };
export const dynamic = "force-dynamic";

const WHEN = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function StewardMessages() {
  await requireSteward();
  if (!(await open())) notFound();
  const all = await conversations();
  const waiting = all.filter((c) => c.waiting).length;
  return (
    <>
      <header>
        <Crumbs trail={trails.stewardMessages} />
        <h1>Messages</h1>
        <p className="lede">
          What members write to the stewards, and what the stewards write back. Every steward reads
          the same conversations; a member reads &ldquo;the stewards&rdquo;, never which of you
          wrote. To write to a member first, open Messages from their row in the{" "}
          <Link href="/members/stewards#members">roll</Link>.
        </p>
      </header>

      <section className="panel stack" aria-labelledby="conversations" data-waiting={waiting}>
        <h2 id="conversations">
          {waiting
            ? `${waiting} waiting on an answer`
            : all.length
              ? "Every conversation is answered"
              : "No messages yet"}
        </h2>
        {all.length ? (
          <ul className="due-list">
            {all.map((c) => (
              <li
                key={c.member_id}
                data-conversation={c.email ?? c.member_id}
                data-waiting={c.waiting ? "" : undefined}
              >
                <div>
                  <p className="due-who">
                    <Link href={`/members/stewards/messages/${c.member_id}`}>
                      <strong>{c.display_name || "No name yet"}</strong>
                    </Link>{" "}
                    <span className="muted">{stageOf(c.stage).label.toLowerCase()}</span>
                  </p>
                  <p>
                    {c.waiting
                      ? `Wrote last, ${WHEN.format(c.last_at)} UTC${c.unread ? `: ${c.unread === 1 ? "1 message" : `${c.unread} messages`} no steward has opened` : ""}.`
                      : `Answered, ${WHEN.format(c.last_at)} UTC.`}
                  </p>
                  <p className="muted due-contact">
                    {c.email ??
                      "Joined with orangecheck and has no email: Messages is the only way to reach them alone."}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            When a member writes to the stewards, it shows here, and every steward is emailed.
          </p>
        )}
      </section>
    </>
  );
}
