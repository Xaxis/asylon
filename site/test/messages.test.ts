// Messages between a member and the stewards (lib/messages.ts): they open only with the privacy
// notice that names them, a message is read as written within its limit, and a run of a member's
// messages emails the stewards once, not once each.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import {
  MAX_MESSAGE,
  MESSAGES_NOTICE,
  messagesOpen,
  parseMessage,
  tellStewards,
} from "../lib/messages.ts";

const root = new URL("../../", import.meta.url);

test("messages open with the privacy notice that names them, and not before", () => {
  assert.equal(messagesOpen(undefined), false);
  assert.equal(messagesOpen(MESSAGES_NOTICE - 1), false);
  assert.equal(messagesOpen(MESSAGES_NOTICE), true);
  assert.equal(messagesOpen(MESSAGES_NOTICE + 1), true);
  // That notice exists and says what Messages keeps and who reads it.
  const notice = readFileSync(new URL(`agreements/privacy/v${MESSAGES_NOTICE}.md`, root), "utf8");
  assert.match(notice, /\*\*Your messages with the stewards:\*\*/);
  assert.match(
    notice,
    /\*\*Your messages with the stewards\*\* are seen by you and by every steward/,
  );
  assert.match(notice, /messages with the stewards,\s+sessions/, "deleted with the account");
  // The one before it does not, so it cannot open them.
  const before = readFileSync(
    new URL(`agreements/privacy/v${MESSAGES_NOTICE - 1}.md`, root),
    "utf8",
  );
  assert.doesNotMatch(before, /messages with the stewards/i);
  const versions = readdirSync(new URL("agreements/privacy/", root)).map((f) =>
    Number(f.slice(1, -3)),
  );
  assert.ok(versions.includes(MESSAGES_NOTICE));
});

test("a message is read as written: line endings made one kind, blank edges trimmed", () => {
  assert.deepEqual(parseMessage("  Hello,\r\nstewards.\r\n\r\n"), {
    ok: true,
    body: "Hello,\nstewards.",
  });
  assert.equal(parseMessage("   \n ").ok, false);
  assert.equal(parseMessage(null).ok, false);
  assert.equal(parseMessage(new File([], "x")).ok, false);
  assert.equal(parseMessage("a".repeat(MAX_MESSAGE)).ok, true);
  const long = parseMessage("a".repeat(MAX_MESSAGE + 1));
  assert.equal(long.ok, false);
  assert.match(long.ok ? "" : long.message, /4001 characters; a message holds at most 4000/);
  // Counted in characters, not UTF-16 units, as the table's char_length counts them.
  assert.equal(parseMessage("🌱".repeat(MAX_MESSAGE)).ok, true);
});

test("the stewards are emailed for the first of a run of messages, not each one", () => {
  const at = new Date();
  assert.equal(tellStewards([]), true, "the first message");
  assert.equal(tellStewards([{ from_member: true, read_at: null }]), false, "one waits unread");
  assert.equal(tellStewards([{ from_member: true, read_at: at }]), true, "a steward read it");
  assert.equal(
    tellStewards([
      { from_member: true, read_at: at },
      { from_member: false, read_at: null },
    ]),
    true,
    "an unread answer from the stewards does not hold the member's email back",
  );
});
