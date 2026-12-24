// What a member is told when a document has more than one version: a signature on an earlier
// version still counts on the path to join, and a newer draft in the repository is out for
// discussion, not open for signing, until the founder enters it in the Register.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parsePathway, questState } from "../lib/pathway.ts";
import { opensWith, publishEffect, versionNotes } from "../lib/register.ts";

test("an earlier signature is named until the member signs the published version", () => {
  assert.deepEqual(versionNotes(3, [2], 3), { signedEarlier: 2, draftAhead: null });
  assert.deepEqual(versionNotes(3, [1, 2], 3), { signedEarlier: 2, draftAhead: null });
  assert.deepEqual(versionNotes(3, [2, 3], 3), { signedEarlier: null, draftAhead: null });
  assert.deepEqual(versionNotes(3, [], 3), { signedEarlier: null, draftAhead: null });
});

test("a newer draft in the repository is named until it is published", () => {
  assert.deepEqual(versionNotes(2, [2], 3), { signedEarlier: null, draftAhead: 3 });
  assert.deepEqual(versionNotes(2, [1], 3), { signedEarlier: 1, draftAhead: 3 });
  assert.deepEqual(versionNotes(3, [2], 3), { signedEarlier: 2, draftAhead: null });
  assert.deepEqual(versionNotes(2, [], undefined), { signedEarlier: null, draftAhead: null });
});

test("the charter step counts a signature on any draft", () => {
  const pathway = parsePathway(
    JSON.parse(readFileSync(new URL("../../data/pathway.json", import.meta.url), "utf8")),
  );
  const quest = pathway.stages
    .flatMap((s) => s.quests)
    .find((q) => q.evidence.kind === "signed" && q.evidence.doc === "charter");
  assert.ok(quest, "a step asks for the charter");
  const evidence = { profile: true, skills: 0, phase0: 0, keys: 0, marks: [] };
  // The portal reads signatures by document, whatever their version (server/members.ts progress).
  assert.equal(questState(quest, { ...evidence, signed: ["charter"] }).done, true);
  assert.equal(questState(quest, { ...evidence, signed: ["letter-of-intent"] }).done, false);
  assert.match(quest.how, /earlier draft still counts/);
});

test("the admin is told what publishing each version would change", () => {
  const privacy = (version: number) => ({
    id: "privacy",
    version,
    kind: "privacy" as const,
    binding: false,
  });
  assert.equal(
    publishEffect(privacy(13), 12, undefined),
    "Puts it in force on /privacy in place of v12, and opens Messages between members and the stewards.",
  );
  assert.equal(opensWith(privacy(13), 12), "Messages between members and the stewards");
  // Once a notice that names messages is in force, a later one opens nothing new.
  assert.equal(
    publishEffect(privacy(14), 13, undefined),
    "Puts it in force on /privacy in place of v13.",
  );
  assert.equal(opensWith(privacy(14), 13), undefined);
  assert.equal(opensWith(privacy(12), 11), undefined);
  assert.match(publishEffect(privacy(11), 12, undefined), /^Older than v12, which members see now/);

  // A notice under another name is no notice /privacy shows: the admin drive's test document.
  assert.equal(
    publishEffect({ ...privacy(13), id: "test-admin-doc-1" }, undefined, undefined),
    "Adds it to the record. No page shows it and no member signs it.",
  );
  assert.equal(opensWith({ ...privacy(13), id: "test-admin-doc-1" }, undefined), undefined);

  const draft = { id: "escrow", version: 1, kind: "agreement" as const, binding: false };
  assert.equal(
    publishEffect(draft, undefined, undefined),
    "Members can read and sign it in Agreements; it is not a step on the path to join. A signature on it binds no one.",
  );
  assert.equal(
    publishEffect({ ...draft, binding: true }, undefined, "a founding member"),
    "Members can read and sign it in Agreements, as a step toward becoming a founding member.",
  );
  assert.equal(
    publishEffect(
      { id: "charter", version: 4, kind: "agreement", binding: true },
      3,
      "a founding member",
    ),
    "Members are shown v4 in place of v3; a signature on an earlier version still counts on their path.",
  );
});
