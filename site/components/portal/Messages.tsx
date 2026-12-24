import type { Message } from "@/server/messages";
import s from "./Path.module.css";

const WHEN = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

/**
 * A member's conversation with the stewards, oldest first. The member reads "the stewards", never
 * which steward, as with an application; the stewards read who wrote. Each side sees when the other
 * opened what it wrote.
 */
export function Messages({
  messages,
  reader,
  name,
}: {
  messages: Message[];
  reader: "member" | "stewards";
  /** The member's name, for the stewards' reading. */
  name?: string;
}) {
  const who = (m: Message) =>
    m.from_member
      ? reader === "member"
        ? "You"
        : name || "The member"
      : reader === "member"
        ? "The stewards"
        : m.steward_name || "A steward";
  const mine = (m: Message) => m.from_member === (reader === "member");
  return (
    <ol className={s.thread} aria-label="Messages, oldest first">
      {messages.map((m) => (
        <li
          key={m.id}
          id={`message-${m.id}`}
          data-role={m.from_member ? "applicant" : "steward"}
          data-message={m.id}
          data-read={m.read_at ? "" : undefined}
        >
          <p className={s.when}>
            {who(m)}, {WHEN.format(m.created_at)} UTC
            {mine(m)
              ? m.read_at
                ? ` · read ${WHEN.format(m.read_at)} UTC`
                : " · not read yet"
              : null}
          </p>
          <p>{m.body}</p>
        </li>
      ))}
    </ol>
  );
}
