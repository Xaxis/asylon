import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/Crumbs";
import { ActionForm } from "@/components/portal/ActionForm";
import { FileFingerprint } from "@/components/portal/FileFingerprint";
import styles from "@/components/Records.module.css";
import { TableScroll } from "@/components/TableScroll";
import { trails } from "@/lib/crumbs";
import { type Finding, LIMITS, OUTCOME_LABEL, standing, WRITTEN } from "@/lib/parcel-checks";
import { parcelRange, parcelValue } from "@/lib/parcel-format";
import { requireViewer } from "@/server/auth/viewer";
import { getMember } from "@/server/members";
import { findingsOn, keepsChecks, parcelScope, shortlist } from "@/server/parcel-checks";
import { dropAction, findingAction } from "../actions";

export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
const ha = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

const VERDICT = {
  meets: "Room enough",
  central: "At the central figure",
  short: "Short of the plan",
  unknown: "Not known",
} as const;

const idOf = async (params: Promise<{ id: string }>) => {
  const id = (await params).id;
  return /^[a-z0-9][a-z0-9-]{0,79}$/.test(id) ? id : null;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const id = await idOf(params);
  const farm = id ? (await parcelScope())?.farms.get(id) : undefined;
  return { title: farm ? farm.name : "Parcel" };
}

/** Who recorded a finding and when, with its document's fingerprint. */
function Recorded({ f }: { f: Finding }) {
  return (
    <p className={styles.meta}>
      {day.format(f.recorded_at)}
      {f.recorded_by ? `, by ${f.recorded_by}` : ""}. Its document&apos;s SHA-256:{" "}
      <span className="mono-break">{f.evidence_sha256}</span>
    </p>
  );
}

export default async function Parcel({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireViewer();
  const id = await idOf(params);
  if (!id) notFound();
  const member = await getMember(viewer.memberId);
  if (!keepsChecks(member.stage, viewer.admin))
    return (
      <>
        <header>
          <p className="label">Parcels</p>
          <h1>A farm the circle is checking</h1>
        </header>
        <section className="panel stack" aria-labelledby="who" data-standing="">
          <h2 id="who">Who keeps them</h2>
          <p style={{ marginBottom: 0 }}>
            The founding circle keeps its checks on the farms it is weighing, members at founding
            member or resident and the founder, since what a test finds bears on a price. The farms
            for sale are public on the <Link href="/location/parcel">parcel checklist</Link>.
          </p>
        </section>
      </>
    );

  const scope = await parcelScope();
  const metric = scope ? scope.country !== "US" : false;
  const farm = scope?.farms.get(id);
  const entries = (await shortlist()).filter((s) => s.parcel === id);
  if (!scope || !farm || !entries.length) notFound();
  const current = entries.find((s) => !s.dropped_at) ?? null;
  const last = current ?? entries[0];
  const findings = await findingsOn([id]);
  const st = standing({
    needs: scope.needs,
    areaHa: farm.area_ha,
    country: scope.country,
    findings,
  });
  const short = st.checks.filter((k) => k.verdict === "short");
  const label = (item: string) =>
    scope.needs.find((n) => n.id === item)?.label ??
    WRITTEN.find((w) => w.id === item)?.label ??
    item;

  return (
    <>
      <header>
        <Crumbs trail={trails.memberParcel(farm.name)} />
        <p className="label">{current ? "On the shortlist" : "Dropped from the shortlist"}</p>
        <h1>{farm.name}</h1>
        <p className="lede">
          {farm.place}. {ha(farm.area_ha)} ha
          {farm.price_usd !== null
            ? `, asking USD ${Math.round(farm.price_usd).toLocaleString("en-US")}`
            : ""}
          . What the research measured of it from maps and records is on the{" "}
          <Link href={`/location/parcel#farm-row-${farm.id}`}>parcel checklist</Link>.
        </p>
      </header>

      <section className="stack" aria-labelledby="why">
        <h2 id="why">{current ? "Why the circle is checking it" : "Why it was dropped"}</h2>
        <p className={styles.note}>{current ? current.reason : last?.dropped_reason}</p>
        <p className="muted" style={{ marginBottom: 0 }}>
          {last
            ? current
              ? `On the shortlist since ${day.format(last.added_at)}${last.added_by ? `, put there by ${last.added_by}` : ""}.`
              : `Shortlisted ${day.format(last.added_at)} and dropped ${last.dropped_at ? day.format(last.dropped_at) : ""}${last.dropped_by ? ` by ${last.dropped_by}` : ""}. What its checks found stays below.`
            : ""}
        </p>
      </section>

      <section className="panel stack" aria-labelledby="stands" data-ready={st.ready}>
        <h2 id="stands">Where it stands</h2>
        <p style={{ marginBottom: 0 }}>
          {st.measuredCount} of {scope.needs.length} thresholds measured; {st.clearCount} of{" "}
          {st.written.length} written checks clear.{" "}
          {st.ready ? (
            <>
              Every threshold is met at least at the plan&apos;s central figure and every written
              check is clear, so the circle can weigh an offer:{" "}
              <Link href="/members/decisions#propose">propose it, by consent</Link>.
            </>
          ) : short.length ? (
            `It is short of the plan on ${short.map((k) => k.need.label.toLowerCase()).join("; ")}.`
          ) : (
            "Until every threshold and written check is in, nothing here rules it in."
          )}
        </p>
      </section>

      <section className="stack" aria-labelledby="plan">
        <h2 id="plan">Against the plan</h2>
        <p className="muted" style={{ marginBottom: 0 }}>
          The thresholds the village plan sets for {scope.checklist.people} people in{" "}
          {scope.checklist.region.region.name}, with the latest measurement of each. Where nothing
          is measured, the listed area alone may settle a threshold, or bound it.
        </p>
        <TableScroll label="The farm against the plan's thresholds">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Threshold</th>
                <th scope="col">The plan asks</th>
                <th scope="col">What is known</th>
                <th scope="col">Verdict</th>
              </tr>
            </thead>
            <tbody>
              {st.checks.map((k) => (
                <tr key={k.need.id} data-need={k.need.id} data-verdict={k.verdict}>
                  <th scope="row">{k.need.label}</th>
                  <td>
                    {parcelValue(k.need.unit, k.need.value.value, metric)}
                    {parcelRange(k.need.unit, k.need.value, metric) ? (
                      <>
                        <br />
                        <span className="muted">
                          range {parcelRange(k.need.unit, k.need.value, metric)}
                        </span>
                      </>
                    ) : null}
                  </td>
                  <td>
                    {k.measured?.value != null ? (
                      <>
                        {parcelValue(k.need.unit, k.measured.value, metric)}, measured
                        <br />
                        <span className="muted">{day.format(k.measured.recorded_at)}</span>
                      </>
                    ) : k.fact && "have" in k.fact ? (
                      `${parcelValue(k.need.unit, k.fact.have, metric)}, from the listed area`
                    ) : k.fact && "at_most" in k.fact ? (
                      `At most ${parcelValue(k.need.unit, k.fact.at_most, metric)}, the listed area`
                    ) : (
                      "Not measured yet"
                    )}
                  </td>
                  <td>
                    <span className={`tag ${styles.tone} ${styles[k.verdict]}`}>
                      {VERDICT[k.verdict]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </section>

      <section className="stack" aria-labelledby="writing">
        <h2 id="writing">In writing</h2>
        <ul className={styles.list}>
          {st.written.map(({ check, finding }) => (
            <li
              key={check.id}
              className={styles.item}
              data-check={check.id}
              data-outcome={finding?.outcome ?? ""}
            >
              <h3>{check.label}</h3>
              <p className={styles.meta}>{check.ask}</p>
              <span
                className={`tag ${styles.tone} ${finding?.outcome ? styles[finding.outcome] : styles.unknown}`}
              >
                {finding?.outcome ? OUTCOME_LABEL[finding.outcome] : "Not recorded yet"}
              </span>
              {finding ? (
                <>
                  <p className={styles.note}>{finding.note}</p>
                  <Recorded f={finding} />
                </>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      {current ? (
        <>
          <section className="panel stack" aria-labelledby="measure-h" id="measure">
            <h2 id="measure-h">Record a measurement</h2>
            <p className="muted" style={{ marginBottom: 0 }}>
              In the unit the plan states beside each threshold. How to measure each, and where the
              region&apos;s records help, is on the{" "}
              <Link href="/location/parcel#p-measure">parcel checklist</Link>. A new measurement of
              the same threshold takes the place of the last in the verdict; both stay on record.
            </p>
            <ActionForm action={findingAction} submit="Record the measurement" busy="Recording…">
              <input type="hidden" name="parcel" value={id} />
              <input type="hidden" name="kind" value="measure" />
              <label className="field">
                <span>What was measured</span>
                <select name="item" required defaultValue="">
                  <option value="" disabled>
                    Choose a threshold
                  </option>
                  {scope.needs.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label}, in {n.unit}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>The amount</span>
                <input name="value" inputMode="decimal" autoComplete="off" required />
              </label>
              <label className="field">
                <span>How it was found: who measured, how and when</span>
                <textarea name="note" rows={3} maxLength={LIMITS.note.max} required />
              </label>
              <FileFingerprint
                name="evidence_sha256"
                typed="evidence_typed"
                label="The report it rests on"
              />
            </ActionForm>
          </section>

          <section className="panel stack" aria-labelledby="written-h" id="written">
            <h2 id="written-h">Record a written check</h2>
            <ActionForm action={findingAction} submit="Record the check" busy="Recording…">
              <input type="hidden" name="parcel" value={id} />
              <input type="hidden" name="kind" value="written" />
              <label className="field">
                <span>Which check</span>
                <select name="item" required defaultValue="">
                  <option value="" disabled>
                    Choose a check
                  </option>
                  {st.written.map(({ check }) => (
                    <option key={check.id} value={check.id}>
                      {check.label}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="field">
                <legend>What it found</legend>
                {(["clear", "problem"] as const).map((o) => (
                  <label key={o} className="check">
                    <input type="radio" name="outcome" value={o} required />
                    <span>{OUTCOME_LABEL[o]}</span>
                  </label>
                ))}
              </fieldset>
              <label className="field">
                <span>What it says, and who wrote it when</span>
                <textarea name="note" rows={3} maxLength={LIMITS.note.max} required />
              </label>
              <FileFingerprint
                name="evidence_sha256"
                typed="evidence_typed"
                label="The letter, study or report"
              />
            </ActionForm>
          </section>
        </>
      ) : null}

      <section className="stack" aria-labelledby="history">
        <h2 id="history">Every finding</h2>
        {findings.length ? (
          <ul className={styles.list} data-findings={findings.length}>
            {[...findings].reverse().map((f) => (
              <li key={f.id} className={styles.item} data-finding={f.item}>
                <h3>
                  {label(f.item)}:{" "}
                  {f.value !== null && f.unit
                    ? parcelValue(f.unit, f.value, metric)
                    : f.outcome
                      ? OUTCOME_LABEL[f.outcome].toLowerCase()
                      : ""}
                </h3>
                <p className={styles.note}>{f.note}</p>
                <Recorded f={f} />
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ marginBottom: 0 }} data-findings="0">
            Nothing is recorded on it yet.
          </p>
        )}
      </section>

      {current ? (
        <section className="panel stack" aria-labelledby="drop-h" id="drop">
          <h2 id="drop-h">Drop it from the shortlist</h2>
          <ActionForm action={dropAction} submit="Drop it" busy="Dropping…" quiet>
            <input type="hidden" name="parcel" value={id} />
            <label className="field">
              <span>Why the circle drops it</span>
              <textarea name="reason" rows={3} maxLength={LIMITS.reason.max} required />
            </label>
            <label className="check">
              <input type="checkbox" name="confirm" />
              <span>
                The circle stops checking this farm. What its checks found stays on record.
              </span>
            </label>
          </ActionForm>
        </section>
      ) : null}
    </>
  );
}
