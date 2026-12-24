import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/portal/ActionForm";
import { countryName, PUBLIC_STATUSES, STATUS_LABEL, TRANSITIONS } from "@/lib/proposals";
import { requireViewer } from "@/server/auth/viewer";
import { myProposals } from "@/server/proposals";
import { proposePlace, withdrawPlace } from "./actions";

export const metadata: Metadata = { title: "Propose a place" };
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export default async function Places() {
  const viewer = await requireViewer();
  const mine = await myProposals(viewer.memberId);
  return (
    <>
      <header>
        <p className="label">Places</p>
        <h1>Propose a place</h1>
        <p className="lede">
          Know a region that deserves research? Propose it. The founder reads every proposal and may
          feature it on the public <Link href="/location">Location</Link> page as a place being
          considered. Featured is not ranked: a place is scored only once its research is written
          down with sources, like every other region.
        </p>
      </header>

      <section className="panel stack" aria-labelledby="propose">
        <h2 id="propose">A new proposal</h2>
        <p className="muted" style={{ margin: 0 }}>
          Name an area, never a home. If the founder features it, its name, country, your reasons
          and your sources are published, with the point rounded to about 11 km, and never your
          name. The founder writes the public reason for featuring it.
        </p>
        <ActionForm action={proposePlace} submit="Propose this place" busy="Proposing…">
          <div className="fields">
            <label className="field">
              <span>Name</span>
              <input
                name="name"
                required
                minLength={3}
                maxLength={120}
                placeholder="Lavalleja hills, Uruguay"
              />
            </label>
            <label className="field">
              <span>Country code</span>
              <input
                name="country"
                required
                minLength={2}
                maxLength={2}
                placeholder="UY"
                autoCapitalize="characters"
              />
              <span className="hint">Two letters, ISO 3166: UY, NZ, US.</span>
            </label>
            <label className="field">
              <span>Latitude</span>
              <input
                name="lat"
                required
                type="number"
                step="any"
                min={-90}
                max={90}
                inputMode="decimal"
              />
            </label>
            <label className="field">
              <span>Longitude</span>
              <input
                name="lon"
                required
                type="number"
                step="any"
                min={-180}
                max={180}
                inputMode="decimal"
              />
            </label>
          </div>
          <p className="hint" style={{ margin: 0 }}>
            The middle of the area, roughly. In OpenStreetMap or Google Maps, right-click it (on a
            phone, press and hold) to see its latitude and longitude, such as -34.9 and -56.2: south
            and west are negative.
          </p>
          <label className="field">
            <span>Why it deserves research</span>
            <textarea name="why" required minLength={20} maxLength={4000} rows={5} />
            <span className="hint">
              What it might offer a village: water, soil, distance from targets, law, people. Plain
              words; at least a sentence.
            </span>
          </label>
          <fieldset className="stack">
            <legend className="field-legend">Sources, if you have them</legend>
            <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
              Pages that support the case and what each says. They are leads for research, not yet
              citations: research reads each before anything is cited.
            </p>
            {[1, 2, 3].map((n) => (
              <div key={n} className="fields">
                <label className="field">
                  <span>Address {n}</span>
                  <input name="source_url" type="url" maxLength={500} placeholder="https://" />
                </label>
                <label className="field">
                  <span>What it says</span>
                  <input name="source_says" maxLength={500} />
                </label>
              </div>
            ))}
          </fieldset>
        </ActionForm>
      </section>

      <section className="panel stack" aria-labelledby="mine">
        <h2 id="mine">Your proposals</h2>
        {mine.length ? (
          <ul className="session-list">
            {mine.map((p) => (
              <li key={p.id} data-proposal={p.id}>
                <div>
                  <strong>{p.name}</strong>{" "}
                  <span className={PUBLIC_STATUSES.includes(p.status) ? "tag defend" : "tag"}>
                    {STATUS_LABEL[p.status]}
                  </span>
                  <p className="muted" style={{ margin: "0.15rem 0 0", fontSize: "0.85rem" }}>
                    {countryName(p.country) ?? p.country} · {p.lat.toFixed(3)}, {p.lon.toFixed(3)} ·
                    proposed {day.format(p.created_at)}
                  </p>
                  {p.public_reason ? (
                    <p style={{ margin: "0.35rem 0 0" }}>The founder: {p.public_reason}</p>
                  ) : null}
                  {p.decision_note && p.status !== "withdrawn" ? (
                    <p className="muted" style={{ margin: "0.35rem 0 0" }}>
                      Note: {p.decision_note}
                    </p>
                  ) : null}
                  {p.region_id ? (
                    <p style={{ margin: "0.35rem 0 0" }}>
                      Scored as <Link href={`/location/${p.region_id}`}>{p.region_id}</Link>.
                    </p>
                  ) : null}
                </div>
                {TRANSITIONS.withdraw.from.includes(p.status) ? (
                  <details>
                    <summary className="linkish">Withdraw</summary>
                    <ActionForm
                      action={withdrawPlace}
                      submit="Withdraw it"
                      busy="Withdrawing…"
                      quiet
                      className="stack revoke"
                    >
                      <input type="hidden" name="id" value={p.id} />
                      <label className="check">
                        <input type="checkbox" name="confirm" required />
                        <span>
                          {p.status === "featured"
                            ? `Withdraw "${p.name}": it comes off the public Location page`
                            : `Withdraw "${p.name}"`}
                        </span>
                      </label>
                    </ActionForm>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            None yet. Your assistant can propose places too, with an access token from your{" "}
            <Link href="/members/account#tokens">Account</Link> page.
          </p>
        )}
      </section>
    </>
  );
}
