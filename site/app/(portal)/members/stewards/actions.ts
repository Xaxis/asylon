"use server";

import { revalidatePath } from "next/cache";
import { type ActionState, done, failed } from "@/lib/action";
import { CRITERION_IDS, type Criterion, STAGE_IDS, type Stage } from "@/lib/stages";
import { clearMark, recordMark } from "@/server/applications";
import { audit } from "@/server/audit";
import { esc, frame, MailNotConfigured, sendMail } from "@/server/auth/mail";
import { requireSteward } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { env } from "@/server/env";
import { newId, setStage } from "@/server/members";

export async function changeStage(_prev: ActionState, form: FormData): Promise<ActionState> {
  const steward = await requireSteward();
  const memberId = String(form.get("member_id") ?? "");
  const to = String(form.get("stage") ?? "") as Stage;
  const note = String(form.get("note") ?? "")
    .trim()
    .slice(0, 500);
  const criterion = String(form.get("criterion") ?? "") as Criterion;
  if (!STAGE_IDS.includes(to)) return failed("Choose a stage.");
  if (!CRITERION_IDS.includes(criterion))
    return failed("Name the written criterion this rests on.");
  if (to !== "interested" && to !== "correspondent" && note.length < 3)
    return failed("Say briefly why, for the record.");
  await setStage(memberId, to, steward.actor, note, criterion);
  revalidatePath("/members", "layout");
  return done("Moved.");
}

/** Records a step the portal cannot see for itself (data/pathway.json: a call, a visit). */
export async function recordStep(_prev: ActionState, form: FormData): Promise<ActionState> {
  const steward = await requireSteward();
  const note = String(form.get("note") ?? "")
    .trim()
    .slice(0, 500);
  const r = await recordMark(
    steward,
    String(form.get("member_id") ?? ""),
    String(form.get("mark") ?? ""),
    note,
  );
  if (!r.ok) return failed(r.message);
  revalidatePath("/members", "layout");
  return done(r.message);
}

/** Takes back a step recorded in error. */
export async function clearStep(_prev: ActionState, form: FormData): Promise<ActionState> {
  const steward = await requireSteward();
  const r = await clearMark(
    steward,
    String(form.get("member_id") ?? ""),
    String(form.get("mark") ?? ""),
  );
  if (!r.ok) return failed(r.message);
  revalidatePath("/members", "layout");
  return done(r.message);
}

export async function postNotice(_prev: ActionState, form: FormData): Promise<ActionState> {
  const steward = await requireSteward();
  const title = String(form.get("title") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  if (title.length < 3 || title.length > 140) return failed("A title of 3 to 140 characters.");
  if (body.length < 10 || body.length > 6000) return failed("A notice of 10 to 6,000 characters.");
  const id = newId("n");
  await pg()`insert into asylon.notices (id, title, body, author) values (${id}, ${title}, ${body}, ${steward.actor})`;
  await audit({ actor: steward.actor, action: "notice.posted", detail: { id, title } });
  revalidatePath("/members", "layout");
  if (form.get("email") !== "on") return done("Posted.");

  const to = await pg()<{ id: string; email: string }[]>`
    select id, email from asylon.members
     where email_updates and email is not null and stage <> 'alumni'`;
  const origin = env().PUBLIC_ORIGIN;
  const html = frame(
    title,
    `<h1 style="font-size:22px;margin:0 0 12px">${esc(title)}</h1>${body
      .split(/\n{2,}/)
      .map(
        (p) => `<p style="margin:0 0 12px;line-height:1.55">${esc(p).replace(/\n/g, "<br>")}</p>`,
      )
      .join(
        "",
      )}<p style="margin:20px 0 0;font-size:13px;color:#6b6b6b">You get these because you asked to, in your profile at ${esc(origin)}/members/profile.</p>`,
    origin,
  );
  let sent = 0;
  try {
    for (const m of to) {
      await sendMail({
        to: m.email,
        subject: title,
        text: `${title}\n\n${body}\n\nYou get these because you asked to: ${origin}/members/profile`,
        html,
        key: `notice-${id}-${m.id}`,
      });
      sent++;
    }
  } catch (e) {
    if (e instanceof MailNotConfigured)
      return done("Posted. Email isn't configured yet, so nothing was sent.");
    return failed(
      `Posted, but email stopped after ${sent} of ${to.length}: ${(e as Error).message}`,
    );
  }
  return done(`Posted and emailed to ${sent} member${sent === 1 ? "" : "s"}.`);
}
