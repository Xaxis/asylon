"use server";

import { revalidatePath } from "next/cache";
import { type ActionState, done } from "@/lib/action";
import { audit } from "@/server/audit";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { SKILL_IDS } from "@/server/skills";

export async function saveSkills(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const known = SKILL_IDS();
  const rows: { member_id: string; skill_id: string; level: number }[] = [];
  for (const [key, value] of form.entries()) {
    if (!key.startsWith("skill:")) continue;
    const id = key.slice(6);
    const level = Number(value);
    if (known.has(id) && [1, 2, 3].includes(level))
      rows.push({ member_id: viewer.memberId, skill_id: id, level });
  }
  await pg().begin(async (tx) => {
    await tx`delete from asylon.member_skills where member_id = ${viewer.memberId}`;
    if (rows.length)
      await tx`insert into asylon.member_skills ${tx(rows, "member_id", "skill_id", "level")}`;
  });
  await audit({ actor: viewer.actor, action: "member.skills", detail: { count: rows.length } });
  revalidatePath("/members", "layout");
  return done(
    rows.length
      ? `Saved ${rows.length} skill${rows.length === 1 ? "" : "s"}.`
      : "Saved. No skills selected.",
  );
}
