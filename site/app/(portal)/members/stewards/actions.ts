"use server";

import { revalidatePath } from "next/cache";
import { type ActionState, done, failed } from "@/lib/action";
import { applyFor } from "@/lib/pathway";
import { CRITERION_IDS, type Criterion, STAGE_IDS, type Stage, stageOf } from "@/lib/stages";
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
  // As no one decides their own application, no steward moves themselves; the founder may, since
  // they could appoint a steward to do it, and the move is on the ledger like any other.
  if (memberId === steward.memberId && !steward.admin)
    return failed("Another steward moves you: no one changes their own stage.");
  if (!STAGE_IDS.includes(to)) return failed("Choose a stage.");
  if (!CRITERION_IDS.includes(criterion))
    return failed("Name the written criterion this rests on.");
  if (to !== "interested" && to !== "correspondent" && note.length < 3)
    return failed("Say briefly why. They can read it in their own records.");
  // An open application decides the move: deciding it in the queue tells them by email and closes
  // it. A move made here around it left the application open and blocked the next one.
  const [open] = await pg()<{ stage: string }[]>`
    select stage from asylon.applications
     where member_id = ${memberId} and status in ('pending', 'more_info')`;
  if (open)
    return failed(
      `They have applied to ${applyFor(open.stage)}. Decide it in the queue, so they hear by email and the application closes.`,
    );
  if (!(await setStage(memberId, to, steward.actor, note, criterion)))
    return failed(`They are already at ${stageOf(to).label.toLowerCase()}; nothing changed.`);
  revalidatePath("/members", "layout");
  return done(`Moved to ${stageOf(to).label.toLowerCase()}.`);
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

/** Takes back a step recorded in error, once the steward ticks that they mean it. */
export async function clearStep(_prev: ActionState, form: FormData): Promise<ActionState> {
  const steward = await requireSteward();
  if (form.get("confirm") !== "on") return failed("Tick the box to clear it.");
  const r = await clearMark(
    steward,
    String(form.get("member_id") ?? ""),
    String(form.get("mark") ?? ""),
  );
  if (!r.ok) return failed(r.message);
  revalidatePath("/members", "layout");
  return done(r.message);
}

/** Members who asked for notices by email. */
async function noticeReaders() {
  return pg()<{ id: string; email: string }[]>`
    select id, email from asylon.members
     where email_updates and email is not null and stage <> 'alumni'`;
}

/**
 * Emails a notice to every member who asked for notices. Each mail's key is the notice and the
 * member, so sending again within a day (Resend keeps a key that long) skips everyone already sent
 * it. The attempt goes in the audit log, which the stewards page reads to say how far it got.
 */
async function emailNotice(
  actor: string,
  n: { id: string; title: string; body: string },
): Promise<{ sent: number; of: number; stopped: string | null } | "unconfigured"> {
  const to = await noticeReaders();
  const origin = env().PUBLIC_ORIGIN;
  const html = frame(
    n.title,
    `<h1 style="font-size:22px;margin:0 0 12px">${esc(n.title)}</h1>${n.body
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
  let stopped: string | null = null;
  try {
    for (const m of to) {
      await sendMail({
        to: m.email,
        subject: n.title,
        text: `${n.title}\n\n${n.body}\n\nYou get these because you asked to: ${origin}/members/profile`,
        html,
        key: `notice-${n.id}-${m.id}`,
      });
      sent++;
    }
  } catch (e) {
    if (e instanceof MailNotConfigured) return "unconfigured";
    stopped = (e as Error).message;
  }
  await audit({
    actor,
    action: "notice.emailed",
    detail: { id: n.id, sent, of: to.length, ...(stopped ? { stopped } : {}) },
  });
  revalidatePath("/members/stewards");
  return { sent, of: to.length, stopped };
}

/** What became of an email: sent to everyone, stopped part way, or not set up. */
function emailed(r: Awaited<ReturnType<typeof emailNotice>>): string {
  if (r === "unconfigured") return "Email isn't configured yet, so nothing was sent.";
  if (r.stopped)
    return `Email stopped after ${r.sent} of ${r.of}: ${r.stopped}. Send the rest from "Email a notice" today; anyone already sent it is not sent it again.`;
  return `Emailed to ${r.sent} member${r.sent === 1 ? "" : "s"}.`;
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
  // Posted either way: a send that stops part way is finished from "Email a notice", never by
  // posting the same notice again.
  return done(`Posted. ${emailed(await emailNotice(steward.actor, { id, title, body }))}`);
}

/** Emails a notice already posted: one posted without email, or the rest after a send stopped. */
export async function sendNotice(_prev: ActionState, form: FormData): Promise<ActionState> {
  const steward = await requireSteward();
  if (form.get("confirm") !== "on") return failed("Tick the box to send it.");
  const [n] = await pg()<{ id: string; title: string; body: string }[]>`
    select id, title, body from asylon.notices where id = ${String(form.get("notice") ?? "")}`;
  if (!n) return failed("Choose a notice.");
  const r = await emailNotice(steward.actor, n);
  const said = `"${n.title}": ${emailed(r)}`;
  return r !== "unconfigured" && !r.stopped ? done(said) : failed(said);
}

/** Takes a notice off every member's home page. The audit keeps its title and text. */
export async function takeDownNotice(_prev: ActionState, form: FormData): Promise<ActionState> {
  const steward = await requireSteward();
  if (form.get("confirm") !== "on") return failed("Tick the box to take it down.");
  const [gone] = await pg()<{ id: string; title: string; body: string }[]>`
    delete from asylon.notices where id = ${String(form.get("notice") ?? "")}
    returning id, title, body`;
  if (!gone) return failed("Choose a notice.");
  await audit({ actor: steward.actor, action: "notice.removed", detail: gone });
  revalidatePath("/members", "layout");
  return done(`Taken down: "${gone.title}". It no longer shows on members' home pages.`);
}
