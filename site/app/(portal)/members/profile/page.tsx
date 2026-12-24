import type { Metadata } from "next";
import { ActionForm } from "@/components/portal/ActionForm";
import { PathNext } from "@/components/portal/Path";
import { ABOUT_MIN, profileMissing } from "@/lib/pathway";
import { CAPITAL, PHASES, RELOCATE } from "@/lib/stages";
import { listText } from "@/lib/text";
import { requireViewer } from "@/server/auth/viewer";
import { getMember } from "@/server/members";
import { saveProfile } from "./actions";

export const metadata: Metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const viewer = await requireViewer();
  const m = await getMember(viewer.memberId);
  const missing = profileMissing(m);
  return (
    <>
      <header>
        <p className="label">Profile</p>
        <h1>About you</h1>
        <p className="lede">
          Only the stewards see this, unless you choose to appear in the member directory. Your
          email is never shown to other members.
        </p>
      </header>
      <ActionForm action={saveProfile} submit="Save profile" sticky>
        <section className="panel stack">
          <h2>Who you are</h2>
          <div className="fields">
            <label className="field">
              <span>Name you go by</span>
              <input
                name="display_name"
                defaultValue={m.display_name}
                maxLength={80}
                autoComplete="name"
              />
            </label>
            <label className="field">
              <span>Where you live, roughly</span>
              <input
                name="home_region"
                defaultValue={m.home_region}
                maxLength={120}
                placeholder="A region, not an address"
              />
            </label>
            <label className="field">
              <span>Country</span>
              <input
                name="country"
                defaultValue={m.country}
                maxLength={80}
                autoComplete="country-name"
              />
            </label>
          </div>
          <label className="field">
            <span>Why you are here</span>
            <textarea name="about" defaultValue={m.about} maxLength={4000} rows={6} />
            <span className="hint">
              What draws you to this, what you hope to give and find. A few sentences is plenty; at
              least {ABOUT_MIN} characters.
            </span>
          </label>
        </section>

        <section className="panel stack">
          <h2>Your household</h2>
          <div className="fields">
            <label className="field">
              <span>Adults</span>
              <input
                name="household_adults"
                type="number"
                min={0}
                max={20}
                defaultValue={m.household_adults}
              />
            </label>
            <label className="field">
              <span>Children</span>
              <input
                name="household_children"
                type="number"
                min={0}
                max={20}
                defaultValue={m.household_children}
              />
            </label>
            <label className="field">
              <span>Could move</span>
              <select
                key={m.relocate_window}
                name="relocate_window"
                defaultValue={m.relocate_window}
              >
                {Object.entries(RELOCATE).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section className="panel stack">
          <h2>Your rough plans</h2>
          <p className="muted">
            Indications only, to help the stewards plan. They bind no one, you can change them any
            time, and they are not a pledge: pledges are separate, and optional.
          </p>
          <fieldset
            className="stack"
            style={{ border: 0, padding: 0, margin: 0, "--stack": "0.5rem" } as React.CSSProperties}
          >
            <legend className="field-legend">Phases you want to take part in</legend>
            {Object.entries(PHASES).map(([k, v]) => (
              <label key={k} className="check">
                <input
                  type="checkbox"
                  name="phases"
                  value={k}
                  defaultChecked={m.phases.includes(k)}
                />
                <span>{v}</span>
              </label>
            ))}
          </fieldset>
          <div className="fields">
            <label className="field">
              <span>Capital you might put toward a home and share</span>
              <select key={m.capital_band} name="capital_band" defaultValue={m.capital_band}>
                {Object.entries(CAPITAL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Hours a month you could give now</span>
              <input
                name="hours_per_month"
                type="number"
                min={0}
                max={400}
                defaultValue={m.hours_per_month}
              />
            </label>
          </div>
        </section>

        <section className="panel stack" id="privacy">
          <h2>Privacy and email</h2>
          <label className="check">
            <input type="checkbox" name="directory_opt_in" defaultChecked={m.directory_opt_in} />
            <span>
              Show my name, region, skills and the first lines of my note in the member directory.
            </span>
          </label>
          <label className="check">
            <input type="checkbox" name="email_updates" defaultChecked={m.email_updates} />
            <span>Email me when the stewards post a notice (rarely; never shared).</span>
          </label>
        </section>
        {missing.length ? (
          <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
            Your profile counts as your introduction once it has {listText(missing)}.
          </p>
        ) : null}
      </ActionForm>
      <PathNext here="/members/profile" />
    </>
  );
}
