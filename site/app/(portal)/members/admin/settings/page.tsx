import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { RankingExplorer } from "@/components/RankingExplorer";
import { trails } from "@/lib/crumbs";
import { siteData, weightThreats } from "@/lib/location";
import { PEOPLE, SETTING_KEYS, SETTING_LABELS, valueWords } from "@/lib/settings";
import { requireAdmin } from "@/server/auth/viewer";
import { readSettings, settingsContext, settingsHistory } from "@/server/settings";
import styles from "../admin.module.css";
import { saveSettingAction } from "./actions";
import { PinFields, SettingForm } from "./SettingForm";

export const metadata: Metadata = { title: "Admin: settings" };
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function Settings() {
  await requireAdmin();
  const [s, history] = await Promise.all([readSettings(), settingsHistory().catch(() => null)]);
  const data = siteData();
  const ctx = settingsContext();
  const names = Object.fromEntries(data.regions.map((r) => [r.id, r.name]));
  const pin = s.values["location.pin"];
  const ranking = s.values["location.ranking"];
  const people = s.values["plan.people"];
  const inForce = SETTING_KEYS.filter((k) => s.values[k] !== undefined);
  return (
    <>
      <header>
        <Crumbs trail={trails.admin("/members/admin/settings")} />
        <h1>Settings</h1>
        <p className="lede">
          Where the village goes and the size it is planned for. A setting is your choice, not
          research: every public page that follows one says so, with your reason, beside what the
          research&apos;s own rule picks. Each save is a new version with its reason, kept for good,
          written to the audit log and the ledger, and the public pages regenerate with it.
        </p>
      </header>

      {!s.held ? (
        <p className="panel form-error" role="alert">
          The settings could not be read from the database, so this page shows the published
          defaults and cannot save. Try again shortly.
        </p>
      ) : null}

      <section className="panel stack" aria-labelledby="in-force">
        <h2 id="in-force">In force</h2>
        {inForce.length ? (
          <ul className={styles.rows}>
            {inForce.map((k) => {
              const v = s.versions[k];
              return (
                <li key={k} data-in-force={k}>
                  <div className={styles.rowMain}>
                    <p className={styles.rowTitle}>{SETTING_LABELS[k]}</p>
                    <p>{valueWords(k, s.values[k], names)}</p>
                    {v ? (
                      <p className="muted" style={{ fontSize: "0.9rem" }}>
                        Version {v.id}, {day.format(new Date(v.setAt))}: {v.reason}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p style={{ margin: 0 }}>
            Nothing is set: every page shows the research&apos;s own choice and the published
            village size.
          </p>
        )}
        <p className="muted" style={{ margin: 0 }}>
          The public list is on <Link href="/location#settings">the location page</Link>.
        </p>
      </section>

      <section className="panel stack stack-5" aria-labelledby="ranking">
        <div>
          <h2 id="ranking">{SETTING_LABELS["location.ranking"]}</h2>
          <p className="muted" style={{ margin: 0 }}>
            Choose the rule and its floors, change the assumptions and the weights, and see each
            rule&apos;s pick and the top ten move before you save. Saved, the public pages follow
            the rule&apos;s first choice under these settings, unless you choose the regions
            yourself below. While that is still the research&apos;s first choice, the backups stay
            the ones the research names for it; otherwise they are the rule&apos;s next picks from
            other countries.
          </p>
        </div>
        <SettingForm
          action={saveSettingAction}
          settingKey="location.ranking"
          submit="Save this ranking"
          reset="Back to the published ranking"
          inForce={ranking !== undefined}
          reasonLabel="Reason, for the record: shown with the setting on the location page"
        >
          <RankingExplorer
            regions={data.regions.map((r) => ({
              id: r.id,
              name: r.name,
              country: r.country,
              scores: r.scores,
            }))}
            criteria={data.criteria.map((c) => ({
              id: c.id,
              label: c.label,
              axis: c.axis,
              weight: c.weight,
            }))}
            threats={weightThreats()}
            published={data.choice}
            initial={ranking ?? {}}
            name="value"
          />
        </SettingForm>
      </section>

      <section className="panel stack stack-5" aria-labelledby="pin">
        <div>
          <h2 id="pin">{SETTING_LABELS["location.pin"]}</h2>
          <p className="muted" style={{ margin: 0 }}>
            Your own first choice and two backups, in place of the rule&apos;s. The public pages say
            the regions are chosen by the founder, give your reason, and name what the
            research&apos;s own rule picks. A region without a full write-up is shown from the
            model&apos;s data, with a line that its write-up is not done yet.
          </p>
        </div>
        <SettingForm
          action={saveSettingAction}
          settingKey="location.pin"
          submit="Choose these regions"
          reset="Back to the rule's choice"
          inForce={pin !== undefined}
          reasonLabel="Why, in a sentence: shown beside the choice on every public page"
          reasonMax={300}
        >
          <PinFields
            regions={data.regions.map((r) => ({ id: r.id, name: r.name, country: r.country }))}
            start={
              pin ?? {
                primary: data.choice.primary,
                backups: [data.choice.backups[0] ?? "", data.choice.backups[1] ?? ""],
              }
            }
            people={ctx.people}
          />
        </SettingForm>
      </section>

      <section className="panel stack stack-5" aria-labelledby="people">
        <div>
          <h2 id="people">{SETTING_LABELS["plan.people"]}</h2>
          <p className="muted" style={{ margin: 0 }}>
            The size the home page&apos;s village is drawn for, and the size the summary and the
            choice&apos;s land figures use. The research plans for {ctx.people}.
          </p>
        </div>
        <SettingForm
          action={saveSettingAction}
          settingKey="plan.people"
          submit="Save the village size"
          reset={`Back to ${ctx.people} people`}
          inForce={people !== undefined}
          reasonLabel="Reason, for the record: shown with the setting on the location page"
        >
          <label className="field" style={{ maxWidth: "14rem" }}>
            <span>People</span>
            <input
              name="people"
              type="number"
              min={PEOPLE.min}
              max={PEOPLE.max}
              step={1}
              defaultValue={people ?? ctx.people}
              required
            />
          </label>
        </SettingForm>
      </section>

      <section className="panel stack" aria-labelledby="history">
        <h2 id="history">Every version</h2>
        {history === null ? (
          <p className="form-error" style={{ margin: 0 }}>
            The history could not be read from the database.
          </p>
        ) : history.length ? (
          <ul className={styles.rows}>
            {history.map((h) => (
              <li key={h.id} data-version={h.id}>
                <div className={styles.rowMain}>
                  <p className={styles.rowTitle}>
                    {SETTING_LABELS[h.key] ?? h.key}, version {h.id}
                  </p>
                  <p>{valueWords(h.key, h.value, names)}</p>
                  <p className="muted" style={{ fontSize: "0.9rem" }}>
                    {when.format(h.set_at)} UTC, by {h.set_by}: {h.reason}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ margin: 0 }}>Nothing has been saved yet.</p>
        )}
      </section>
    </>
  );
}
