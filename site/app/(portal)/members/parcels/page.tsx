import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/portal/ActionForm";
import styles from "@/components/Records.module.css";
import { LIMITS, SHORTLIST_MAX, standing } from "@/lib/parcel-checks";
import { requireViewer } from "@/server/auth/viewer";
import { getMember } from "@/server/members";
import { findingsOn, keepsChecks, parcelScope, shortlist } from "@/server/parcel-checks";
import { shortlistAction } from "./actions";

export const metadata: Metadata = { title: "Parcels" };
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
const ha = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const usd = (n: number | null) =>
  n === null ? "no asking price listed" : `asking USD ${Math.round(n).toLocaleString("en-US")}`;

export default async function Parcels() {
  const viewer = await requireViewer();
  const member = await getMember(viewer.memberId);
  const keeps = keepsChecks(member.stage, viewer.admin);
  const head = (
    <header>
      <p className="label">Parcels</p>
      <h1>The farms the circle is checking</h1>
      <p className="lede">
        Before anyone pledges capital, the founding circle shortlists two or three farms and checks
        each: the plan&apos;s thresholds measured on the ground, and the title, water, soil and
        rules in writing. Each finding is recorded here with the fingerprint of the document it
        rests on, and sealed into the public ledger as a salted fingerprint.
      </p>
    </header>
  );
  if (!keeps)
    return (
      <>
        {head}
        <section className="panel stack" aria-labelledby="who" data-standing="">
          <h2 id="who">Who keeps them</h2>
          <p style={{ marginBottom: 0 }}>
            The founding circle keeps these checks, members at founding member or resident and the
            founder, since what a test finds on a farm bears on its price. You will see them once
            you are at founding member or resident. What a farm there must have, and the farms for
            sale, are public on the <Link href="/location/parcel">parcel checklist</Link>.
          </p>
        </section>
      </>
    );

  const scope = await parcelScope();
  const all = await shortlist();
  const active = all.filter((s) => !s.dropped_at);
  const dropped = all.filter((s) => s.dropped_at);
  const findings = await findingsOn(active.map((a) => a.parcel));
  const farms = scope?.farms ?? new Map();
  const choices = [...farms.values()]
    .filter((f) => !active.some((a) => a.parcel === f.id))
    .sort((a, b) => {
      const rank = (id: string) =>
        id === scope?.named.target ? 0 : id === scope?.named.runnerUp ? 1 : 2;
      return rank(a.id) - rank(b.id) || a.name.localeCompare(b.name);
    });

  return (
    <>
      {head}
      <section className="stack" aria-labelledby="shortlist">
        <h2 id="shortlist">The shortlist</h2>
        {active.length ? (
          <ul className={styles.list} data-shortlist={active.length}>
            {active.map((s) => {
              const farm = farms.get(s.parcel);
              const st =
                farm && scope
                  ? standing({
                      needs: scope.needs,
                      areaHa: farm.area_ha,
                      country: scope.country,
                      findings: findings.filter((f) => f.parcel === s.parcel),
                    })
                  : null;
              const short = st?.checks.filter((k) => k.verdict === "short") ?? [];
              return (
                <li key={s.id} className={styles.item} data-parcel={s.parcel}>
                  <h3>
                    <Link href={`/members/parcels/${s.parcel}`}>{farm?.name ?? s.parcel}</Link>
                  </h3>
                  <p className={styles.meta}>
                    {farm ? `${farm.place}. ${ha(farm.area_ha)} ha, ${usd(farm.price_usd)}. ` : ""}
                    On the shortlist since {day.format(s.added_at)}
                    {s.added_by ? `, put there by ${s.added_by}` : ""}.
                  </p>
                  {st && scope ? (
                    <>
                      <p>
                        {st.measuredCount} of {scope.needs.length} thresholds measured;{" "}
                        {st.clearCount} of {st.written.length} written checks clear.
                        {short.length
                          ? ` Short of the plan on ${short.map((k) => k.need.label.toLowerCase()).join("; ")}.`
                          : ""}
                      </p>
                      <span
                        className={`tag ${styles.tone} ${st.ready ? styles.clear : short.length ? styles.short : styles.unknown}`}
                        data-ready={st.ready}
                      >
                        {st.ready
                          ? "Every check met"
                          : short.length
                            ? "Short of the plan"
                            : "Checks still to do"}
                      </span>
                    </>
                  ) : (
                    <p>It is not among the farms for sale in the region in force.</p>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p style={{ marginBottom: 0 }} data-shortlist="0">
            No farm is on the shortlist yet.
          </p>
        )}
      </section>

      <section className="panel stack" aria-labelledby="add" id="shortlist-add">
        <h2 id="add">Put a farm on the shortlist</h2>
        {!farms.size ? (
          <p style={{ marginBottom: 0 }}>
            The region in force has no farms for sale gathered yet, so there is nothing to
            shortlist. The <Link href="/location/parcel">parcel checklist</Link> says what a farm
            there must have.
          </p>
        ) : active.length >= SHORTLIST_MAX ? (
          <p style={{ marginBottom: 0 }} data-full="">
            The shortlist holds {SHORTLIST_MAX} farms, as many as the plan has the circle check at
            once. Drop one from its own page to make room.
          </p>
        ) : (
          <>
            <p className="muted" style={{ marginBottom: 0 }}>
              From the {farms.size} farms for sale the research gathered in the region in force,
              with what it measured of each on the{" "}
              <Link href="/location/parcel#farms">parcel checklist</Link>. Any contract to buy is
              one the circle can walk away from if a check fails.
            </p>
            <ActionForm action={shortlistAction} submit="Put it on the shortlist" busy="Adding…">
              <label className="field">
                <span>The farm</span>
                <select name="parcel" required defaultValue="">
                  <option value="" disabled>
                    Choose a farm
                  </option>
                  {choices.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                      {f.id === scope?.named.target
                        ? " (the research's target)"
                        : f.id === scope?.named.runnerUp
                          ? " (the research's runner up)"
                          : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Why the circle should check it</span>
                <textarea name="reason" rows={3} maxLength={LIMITS.reason.max} required />
              </label>
            </ActionForm>
          </>
        )}
      </section>

      {dropped.length ? (
        <section className="stack" aria-labelledby="dropped">
          <h2 id="dropped">Dropped</h2>
          <ul className={styles.list} data-dropped={dropped.length}>
            {dropped.map((s) => (
              <li key={s.id} className={styles.item} data-parcel={s.parcel}>
                <h3>
                  <Link href={`/members/parcels/${s.parcel}`}>
                    {farms.get(s.parcel)?.name ?? s.parcel}
                  </Link>
                </h3>
                <p className={styles.meta}>
                  Shortlisted {day.format(s.added_at)}, dropped{" "}
                  {s.dropped_at ? day.format(s.dropped_at) : ""}
                  {s.dropped_by ? ` by ${s.dropped_by}` : ""}.
                </p>
                <p className={styles.note}>{s.dropped_reason}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
