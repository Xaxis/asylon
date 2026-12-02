// What a member is told when a document has more than one version: a signature on an earlier
// version still counts on the path to join, and a newer draft in the repository is out for
// discussion, not open for signing, until the founder enters it in the Register.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parsePathway, questState } from "../lib/pathway.ts";
import { versionNotes } from "../lib/register.ts";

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
