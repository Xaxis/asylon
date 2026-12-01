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
import { cache } from "react";
import { siteData } from "@/lib/location";
import { readJson } from "@/lib/repo";
import {
  type Context,
  type InForce,
  loadSettings,
  type Row,
  SETTING_KEYS,
  type SettingKey,
} from "@/lib/settings";
import { audit } from "./audit";
import type { Viewer } from "./auth/viewer";
import { sha256 } from "./crypto";
import { pg } from "./db";
import { appendEntry } from "./ledger";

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
      // Who set it, as a public page may say it: the founder, or a steward by name. Never an
      // address.
      async () =>
        pg()<Row[]>`
          select distinct on (v.key) v.id, v.key, v.value, v.reason, v.set_at,
                 case when v.set_by_role = 'admin' then 'the founder'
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
                else coalesce(nullif(m.display_name, ''), 'a steward') end as set_by
      from asylon.settings_versions v
      left join asylon.members m on m.id = v.set_by
     order by v.id desc
     limit 500`;
}

/**
 * Saves a new version of one setting: the version row, its audit row and its ledger entry, all or
 * none. The value is already parsed (null: back to the published default). The ledger entry holds
 * the key, the version, and fingerprints of the value and the reason, never who set it by address.
 */
export async function saveSetting(
  key: SettingKey,
  value: unknown,
  reason: string,
  by: Viewer,
): Promise<{ id: number; seq: number }> {
  if (!SETTING_KEYS.includes(key)) throw new Error(`not a setting: ${key}`);
  if (!by.admin && !by.steward) throw new Error("only the founder or a steward saves settings");
  return pg().begin(async (tx) => {
    const [row] = await tx<{ id: number; set_at: Date }[]>`
      insert into asylon.settings_versions (key, value, reason, set_by, set_by_role)
      values (${key}, ${value === null ? null : tx.json(value)}, ${reason}, ${by.memberId},
              ${by.admin ? "admin" : "steward"})
      returning id, set_at`;
    if (!row) throw new Error("The setting was not saved.");
    await audit(
      {
        actor: by.email,
        action: "admin.setting_saved",
        detail: { key, version: row.id, value, reason },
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
  });
}
