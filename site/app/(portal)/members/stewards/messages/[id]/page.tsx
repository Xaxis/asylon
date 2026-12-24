import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/Crumbs";
import { ActionForm } from "@/components/portal/ActionForm";
import { Messages } from "@/components/portal/Messages";
import { trails } from "@/lib/crumbs";
import { MAX_MESSAGE } from "@/lib/messages";
import { stageOf } from "@/lib/stages";
import { requireSteward } from "@/server/auth/viewer";
import { conversation, markRead, memberOf, open } from "@/server/messages";
import { answerAction } from "../actions";

export const metadata: Metadata = { title: "Messages" };
export const dynamic = "force-dynamic";

export default async function StewardConversation({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireSteward();
  if (!(await open())) notFound();
  const member = await memberOf((await params).id);
  if (!member) notFound();
  const own = member.id === viewer.memberId;
  const messages = await conversation(member.id);
  // A steward has now opened what the member wrote: the member sees it read.
  if (!own) await markRead(member.id, "stewards");
  const name = member.display_name || "No name yet";
  return (
    <>
      <header>
        <Crumbs trail={trails.stewardConversation(name)} />
        <h1>{name}</h1>
        <p className="lede">
          {stageOf(member.stage).label}.{" "}
          {member.email
            ? `${member.email}. When you write, they are emailed that the stewards wrote, never what.`
            : "Joined with orangecheck and gave no email address: what you write waits for them on their overview."}
        </p>
      </header>

      <section className="panel stack" aria-labelledby="conversation">
        <h2 id="conversation">Conversation</h2>
        {messages.length ? (
          <Messages messages={messages} reader="stewards" name={member.display_name} />
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            No messages yet. You can write first.
          </p>
        )}
      </section>

      {own ? (
        <p className="panel" style={{ margin: 0 }}>
          This is your own conversation with the stewards. Write to them from Messages, as a member.
        </p>
      ) : (
        <ActionForm action={answerAction} submit="Send for the stewards" busy="Sending…">
          <section className="panel stack" aria-labelledby="write">
            <h2 id="write">Write to {member.display_name || "them"}</h2>
            <input type="hidden" name="member_id" value={member.id} />
            <label className="field">
              <span>Your message, signed &ldquo;the stewards&rdquo;</span>
              <textarea name="body" rows={6} maxLength={MAX_MESSAGE} required />
            </label>
            <p className="muted" style={{ margin: 0 }}>
              Other stewards see that you wrote it; the member does not. It is in the audit log
              without its words.
            </p>
          </section>
        </ActionForm>
      )}
    </>
  );
}
