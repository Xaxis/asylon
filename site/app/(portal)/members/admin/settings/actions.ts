"use server";

import { type ActionState, done, failed } from "@/lib/action";
import { SETTING_KEYS, type SettingKey } from "@/lib/settings";
import { requireAdmin } from "@/server/auth/viewer";
import { applySetting } from "@/server/settings";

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
 * public page regenerate with it (`applySetting`, which the MCP server calls too).
 */
export async function saveSettingAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const key = text(form, "key") as SettingKey;
  if (!SETTING_KEYS.includes(key)) return failed("That is not a setting.");
  const reason = String(form.get("reason") ?? "");
  const r = await applySetting(admin, key, posted(key, form, reason.trim()), reason);
  return r.ok ? done(r.message) : failed(r.message);
}
