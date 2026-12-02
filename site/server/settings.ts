/**
 * The founder's settings in the database (asylon.settings_versions, migration 0006): read once a
 * request, written one version at a time with its audit row and its ledger entry in a single
 * transaction. What each setting may hold is site/lib/settings.ts.
 *
 * Public pages are prerendered, so they read the settings when they are built and again whenever a
 * save revalidates them. If the database cannot be read, every page renders the published defaults
 * and says nothing about settings: it cannot know what is set.
 */
import "server-only";
import { canonical } from "@asylon/model/canonical";
import { revalidatePath } from "next/cache";
import { cache } from "react";
import { siteData } from "@/lib/location";
import { readJson } from "@/lib/repo";
import {
  CIRCLE,
  type Context,
  type InForce,
  loadSettings,
  type Pin,
  parseValue,
  pinWarnings,
  type Row,
  reasonSchema,
  SETTING_KEYS,
  type SettingKey,
} from "@/lib/settings";
import { audit } from "./audit";
import type { Viewer } from "./auth/viewer";
import { sha256 } from "./crypto";
import { pg } from "./db";
import { appendEntry } from "./ledger";
import type { Sql } from "./sql";

/** Who saves a setting: the founder or a steward, from the admin page or through an MCP token. */
export type SettingActor = Pick<Viewer, "memberId" | "actor" | "steward" | "admin"> & {
  /** The access token's name, when the save came through /api/mcp. */
  via?: string;
};

/** What values are checked against: the scored regions and the published village size. */
export function settingsContext(): Context {
  const { plan_people } = readJson<{ plan_people: number }>("data/site-choice.json");
  return {
    regions: siteData().regions.map((r) => ({
      id: r.id,
      country: r.country,
      name: r.name,
      scores: r.scores,
    })),
    people: plan_people,
  };
}

/** The settings in force, read once a request; the published defaults if the database fails. */
export const readSettings = cache(
  (): Promise<InForce> =>
    loadSettings(
      // Who set it, as a public page may say it: the founder, a steward by name, or the founding
      // circle by a binding vote. Never an address.
      async () =>
        pg()<Row[]>`
          select distinct on (v.key) v.id, v.key, v.value, v.reason, v.set_at,
                 case when v.set_by_role = 'admin' then 'the founder'
                      when v.set_by_role = 'circle' then ${CIRCLE}
                      else coalesce(nullif(m.display_name, ''), 'a steward') end as set_by
            from asylon.settings_versions v
            left join asylon.members m on m.id = v.set_by
           order by v.key, v.id desc`,
      settingsContext(),
      (e) => console.error("settings:", e instanceof Error ? e.message : e),
    ),
);

export interface HistoryRow {
  id: number;
  key: SettingKey;
  value: unknown;
  reason: string;
  set_at: Date;
  set_by: string;
}

/** Every version ever saved, newest first, for the admin page. */
export async function settingsHistory(): Promise<HistoryRow[]> {
  return pg()<HistoryRow[]>`
    select v.id, v.key, v.value, v.reason, v.set_at,
           case when v.set_by_role = 'admin' then 'the founder'
                when v.set_by_role = 'circle' then ${CIRCLE}
                else coalesce(nullif(m.display_name, ''), 'a steward') end as set_by
      from asylon.settings_versions v
      left join asylon.members m on m.id = v.set_by
     order by v.id desc
     limit 500`;
}

/** Who a version is written for: the founder or a steward, or the founding circle by its vote. */
type Setter =
  | { role: "admin" | "steward"; memberId: string; actor: string; via: Record<string, string> }
  | { role: "circle"; round: number };

/**
 * Writes one version inside `tx`: the version row, its audit row and its ledger entry. The value is
 * already parsed (null: back to the published default). The ledger entry holds the key, the
 * version, and fingerprints of the value and the reason, never who set it by address. A binding
 * vote's result is written here too (site/server/vote.ts), inside the transaction that closes its
 * round, credited to the founding circle.
 */
export async function writeSetting(
  tx: Sql,
  key: SettingKey,
  value: unknown,
  reason: string,
  who: Setter,
): Promise<{ id: number; seq: number }> {
  if (!SETTING_KEYS.includes(key)) throw new Error(`not a setting: ${key}`);
  const [row] = await tx<{ id: number; set_at: Date }[]>`
    insert into asylon.settings_versions (key, value, reason, set_by, set_by_role)
    values (${key}, ${value === null ? null : tx.json(value)}, ${reason},
            ${who.role === "circle" ? `vote:${who.round}` : who.memberId}, ${who.role})
    returning id, set_at`;
  if (!row) throw new Error("The setting was not saved.");
  await audit(
    {
      actor: who.role === "circle" ? CIRCLE : who.actor,
      action: "admin.setting_saved",
      detail: {
        key,
        version: row.id,
        value,
        reason,
        ...(who.role === "circle" ? { via: "vote", round: who.round } : who.via),
      },
    },
    tx,
  );
  const { seq } = await appendEntry(tx, {
    kind: "setting",
    refId: `${key}#${row.id}`,
    memberId: null,
    record: {
      type: "setting",
      key,
      version: row.id,
      default: value === null,
      value_sha256: sha256(canonical(value)),
      reason_sha256: sha256(reason),
      at: row.set_at.toISOString(),
    },
  });
  return { id: row.id, seq };
}

/** Saves a new version of one setting for the founder or a steward, all or none (writeSetting). */
export async function saveSetting(
  key: SettingKey,
  value: unknown,
  reason: string,
  by: SettingActor,
): Promise<{ id: number; seq: number }> {
  if (!by.admin && !by.steward) throw new Error("only the founder or a steward saves settings");
  return pg().begin((tx) =>
    writeSetting(tx, key, value, reason, {
      role: by.admin ? "admin" : "steward",
      memberId: by.memberId,
      actor: by.actor,
      via: by.via ? { via: "mcp", token: by.via } : { via: "portal" },
    }),
  );
}

/**
 * Checks and saves one setting for the founder or a steward, from the admin page or the MCP server
 * alike: the value and the reason parsed (a refused value is refused before anything is written),
 * a value already in force refused, then saved as a new version and every prerendered public page
 * told to regenerate. `raw` null puts the key back to its published default.
 */
export async function applySetting(
  by: SettingActor,
  key: string,
  raw: unknown,
  reasonRaw: unknown,
): Promise<{ ok: true; version: number; message: string } | { ok: false; message: string }> {
  if (!SETTING_KEYS.includes(key as SettingKey))
    return { ok: false, message: "That is not a setting." };
  const k = key as SettingKey;
  const reason = reasonSchema.safeParse(reasonRaw ?? "");
  if (!reason.success)
    return { ok: false, message: reason.error.issues[0]?.message ?? "Give a reason." };
  const ctx = settingsContext();
  // A pin carries its reason inside it, as the page says it.
  const value = parseValue(
    k,
    k === "location.pin" && raw !== null && typeof raw === "object"
      ? { ...(raw as object), reason: reason.data }
      : raw,
    ctx,
  );
  if (!value.ok) return { ok: false, message: value.message };
  const now = await readSettings();
  if (!now.held)
    return {
      ok: false,
      message: "The settings could not be read from the database, so nothing was saved.",
    };
  if (canonical(now.values[k] ?? null) === canonical(value.value))
    return {
      ok: false,
      message:
        value.value === null
          ? "That is already the published default: nothing was saved."
          : "That is already in force: nothing was saved.",
    };
  let saved: { id: number };
  try {
    saved = await saveSetting(k, value.value, reason.data, by);
  } catch (e) {
    console.error("settings: save failed", e instanceof Error ? e.message : e);
    return {
      ok: false,
      message: "The database refused the change, so nothing was saved. Try again.",
    };
  }
  // Every prerendered public page reads the settings: each regenerates on its next visit.
  revalidatePath("/", "layout");
  const warn = k === "location.pin" && value.value ? pinWarnings(value.value as Pin, ctx) : [];
  return {
    ok: true,
    version: saved.id,
    message: [
      value.value === null
        ? `Back to the published default, as version ${saved.id}.`
        : `Saved as version ${saved.id}.`,
      "The public pages follow it from their next visit.",
      ...warn,
    ].join(" "),
  };
}
