import { reminderCalendar, schedule } from "@/lib/reminders";
import { apiViewer } from "@/server/auth/viewer";
import { env } from "@/server/env";
import { refreshRule, remindersOf } from "@/server/reminders";

export const dynamic = "force-dynamic";

/** One of the member's own reminders as a calendar file: its dates, never the wallet's name. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const viewer = await apiViewer(req);
  if (viewer instanceof Response) return viewer;
  const { id } = await ctx.params;
  const r = /^\d{1,12}$/.test(id)
    ? (await remindersOf(viewer.memberId)).find((x) => x.id === Number(id))
    : undefined;
  if (!r) return new Response("No such reminder of yours.\n", { status: 404 });
  const ics = reminderCalendar(
    { id: r.id, movedOn: r.moved_on },
    schedule(r.lock_blocks, r.moved_on, refreshRule()),
    new Date(),
    env().PUBLIC_ORIGIN,
  );
  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="asylon-reminder-${r.id}.ics"`,
      "cache-control": "private, no-store",
    },
  });
}
