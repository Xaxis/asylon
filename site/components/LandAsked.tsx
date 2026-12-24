import Link from "next/link";
import type { Choice } from "@/lib/choice";
import { longDate, usd } from "@/lib/format";
import { moneyPath } from "@/lib/money";
import { parcelChecklist } from "@/lib/parcel";
import { parcelCandidates } from "@/lib/parcel-candidates";
import { numberWord } from "@/lib/text";

/**
 * What land is listed at, beside the plan's land share. The plan prices only the hectares the
 * village needs, at the region's price a hectare, but farms are sold whole: the cheapest listed farm
 * big enough for the village, and the farm to visit first, said as a household's part of them for a
 * founding circle at each end of its size. From data/parcel-candidates.json through
 * parcelCandidates(); nothing when no farms were gathered for the primary in force.
 */
export function LandAsked({ c }: { c: Choice }) {
  const checklist = parcelChecklist(c);
  const f = checklist ? parcelCandidates(c, checklist.grown) : null;
  if (!f) return null;
  const [fewest, most] = moneyPath().circle;
  const priced = f.rows.filter(
    (r) => r.c.price_usd !== null && !r.now.some((k) => k.verdict === "short"),
  );
  const cheapest = priced.reduce<(typeof priced)[number] | null>(
    (a, r) => (a === null || (r.c.price_usd ?? 0) < (a.c.price_usd ?? 0) ? r : a),
    null,
  );
  const share = (price: number) => `${usd(price / most)} to ${usd(price / fewest)} a household`;
  const target = f.target.row.c;
  return (
    <p className="land-asked" data-land-asked="">
      The land share prices only the {f.planLand.now.ha.toFixed(1)} ha the village of {f.people}{" "}
      needs, at {usd(f.landUsdHa)} a hectare. Farms are sold whole, and{" "}
      {(cheapest?.c.price_usd ?? 0) > f.planLand.now.usd ? "none asks" : "few ask"} so little: of
      the {priced.length > 12 ? priced.length : numberWord(priced.length)} priced farms big enough
      listed on {longDate(f.asOf)}
      {cheapest?.c.price_usd ? (
        <>
          , the cheapest asks {usd(cheapest.c.price_usd)} ({share(cheapest.c.price_usd)})
        </>
      ) : null}
      {target.price_usd ? (
        <>
          , and the farm to visit first asks {usd(target.price_usd)} ({share(target.price_usd)})
        </>
      ) : null}
      . <Link href="/location/parcel#farms">The farms, measured</Link>
    </p>
  );
}
