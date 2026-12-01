"use server";

import { canonical } from "@asylon/model/canonical";
import { revalidatePath } from "next/cache";
import { type ActionState, done, failed } from "@/lib/action";
import {
  type Pin,
  parseValue,
  pinWarnings,
  reasonSchema,
  SETTING_KEYS,
  type SettingKey,
} from "@/lib/settings";
import { requireAdmin } from "@/server/auth/viewer";
import { readSettings, saveSetting, settingsContext } from "@/server/settings";

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

/** The value a form posted for its key, before parsing. Null with `reset`: the published default. */
function posted(key: SettingKey, form: FormData, reason: string): unknown {
  if (form.get("reset") === "1") return null;
  switch (key) {
    case "location.ranking":
      try {
        return JSON.parse(text(form, "value") || "{}");
      } catch {
        return undefined;
      }
    case "location.pin":
      return {
        primary: text(form, "primary"),
        backups: [text(form, "backup1"), text(form, "backup2")],
        reason,
      };
    case "plan.people":
      return text(form, "people") === "" ? undefined : Number(text(form, "people"));
  }
}

/**
 * Saves one setting as a new version, with its reason, audit row and ledger entry, then has every
 * public page regenerate with it. A value the schema refuses is refused here, before anything is
 * written.
 */
export async function saveSettingAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const key = text(form, "key") as SettingKey;
  if (!SETTING_KEYS.includes(key)) return failed("That is not a setting.");
  const reason = reasonSchema.safeParse(form.get("reason") ?? "");
  if (!reason.success) return failed(reason.error.issues[0]?.message ?? "Give a reason.");
  const ctx = settingsContext();
  const value = parseValue(key, posted(key, form, reason.data), ctx);
  if (!value.ok) return failed(value.message);
  const now = await readSettings();
  if (!now.held)
    return failed("The settings could not be read from the database, so nothing was saved.");
  if (canonical(now.values[key] ?? null) === canonical(value.value))
    return failed(
      value.value === null
        ? "That is already the published default: nothing was saved."
        : "That is already in force: nothing was saved.",
    );
  let saved: { id: number };
  try {
    saved = await saveSetting(key, value.value, reason.data, admin);
  } catch (e) {
    console.error("settings: save failed", e instanceof Error ? e.message : e);
    return failed("The database refused the change, so nothing was saved. Try again.");
  }
  // Every prerendered public page reads the settings: each regenerates on its next visit.
  revalidatePath("/", "layout");
  const warn = key === "location.pin" && value.value ? pinWarnings(value.value as Pin, ctx) : [];
  return done(
    [
      value.value === null
        ? `Back to the published default, as version ${saved.id}.`
        : `Saved as version ${saved.id}.`,
      "The public pages follow it from their next visit.",
      ...warn,
    ].join(" "),
  );
}
