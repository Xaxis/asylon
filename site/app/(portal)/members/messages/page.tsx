import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/portal/ActionForm";
import { Messages } from "@/components/portal/Messages";
import { MAX_MESSAGE } from "@/lib/messages";
import { requireViewer } from "@/server/auth/viewer";
import { conversation, markRead, open } from "@/server/messages";
import { writeAction } from "./actions";

export const metadata: Metadata = { title: "Messages" };
export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const viewer = await requireViewer();
  if (!(await open())) notFound();
  const messages = await conversation(viewer.memberId);
  // Shown now, so what the stewards wrote is read; the page above still marks what was new.
  await markRead(viewer.memberId, "member");
  const unread = messages.filter((m) => !m.from_member && !m.read_at).length;
  return (
    <>
      <header>
        <p className="label">Messages</p>
        <h1>Messages with the stewards</h1>
        <p className="lede">
          Write to the stewards about anything: a step on your path, your application, what we hold
          about you. Every steward can read it, and no one else.{" "}
          {viewer.email
            ? "When they answer, we email you that they have, never what they wrote."
            : "You gave no email address, so their answers wait for you here and on your overview."}
        </p>
      </header>

      <section className="panel stack" aria-labelledby="conversation" data-unread={unread}>
        <h2 id="conversation">
          {unread
            ? `${unread === 1 ? "A new message" : `${unread} new messages`} from the stewards`
            : "Your conversation"}
        </h2>
        {messages.length ? (
          <Messages messages={messages} reader="member" />
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            Nothing yet. What you write, and what the stewards write to you, shows here, oldest
            first.
          </p>
        )}
      </section>

      <ActionForm action={writeAction} submit="Send to the stewards" busy="Sending…">
        <section className="panel stack" aria-labelledby="write">
          <h2 id="write">Write to the stewards</h2>
          <label className="field">
            <span>Your message</span>
            <textarea name="body" rows={6} maxLength={MAX_MESSAGE} required />
          </label>
          <p className="muted" style={{ margin: 0 }}>
            It is kept with your account: you can download it from your Account page, and it is
            deleted with your account.
          </p>
        </section>
      </ActionForm>
    </>
  );
}
