import { plan } from "@asylon/model";
import Link from "next/link";
import type { Choice } from "@/lib/choice";
import { usd } from "@/lib/format";
import { householdSpan, moneyPath } from "@/lib/money";
import { countryOf, pricedThere, standingIn } from "@/lib/regional";
import { listText } from "@/lib/text";
import { villageData } from "@/lib/village";

/**
 * Home's answer to "what does it cost": the model's range for what a founding household pays (lib/money.ts, the
 * payments Join and the summary give), with the build cost a person for the planned size in the
 * chosen region as its note. That is computed here rather than read from data/derived/plan.json,
 * so a region or size the founder sets is costed too. Where the model leaves the household figure
 * unpriced, the build cost a person leads, as before.
 */
export function HomeCost({ c }: { c: Choice }) {
  const primary = c.regions.find((r) => r.role === "primary");
  const v = villageData();
  const climate = primary ? v.climates[primary.id] : undefined;
  if (!climate) return null;
  const p = plan(v.inputs, climate, { people: c.people, diet: "plant" });
  const each = p.totals.capex_per_person;
  const { borrowed, unpriced } = standingIn(climate, v.inputs);
  const there = pricedThere(climate, p.inputs_used, v.prices).length > 0;
  // What a household pays, the payments Join and the summary give, leads: a visitor reading
  // "a person" took the village's build cost for their own bill, then met a larger one on Join.
  const m = moneyPath();
  const total = householdSpan(m);
  if (total)
    return (
      <li>
        <Link className="answer" href="/join#cost">
          <span className="answer-q">What it costs</span>
          <span className="answer-a">
            {usd(total[0])} to {usd(total[1])} a household
          </span>
          <span className="answer-note">
            The model&apos;s range for a founding household in the first homes: its part of the
            founding fund and the land, and its share of the build
            {m.region !== primary?.region.name ? `, costed for ${m.region}` : ""}. Costs not yet
            priced, and farms that ask more than the land share, would add to it. The whole village
            of {c.people} costs {usd(each.value)} a person to build.{" "}
            <span className="answer-go">Your money, step by step</span>
          </span>
        </Link>
      </li>
    );
  return (
    <li>
      <Link className="answer" href="/village">
        <span className="answer-q">What it costs</span>
        <span className="answer-a">{usd(each.value)} a person</span>
        <span className="answer-note">
          To build a village of {c.people}, from {usd(each.low)} to {usd(each.high)}, at US prices
          {there ? `, with some costs priced in ${countryOf(climate)}` : ""}
          {borrowed.length
            ? `${there ? ", and" : ", with"} US values for the ${listText(borrowed)} for now`
            : ""}
          {unpriced.length
            ? `${borrowed.length || there ? ", and" : ", with"} no figure yet for the ${listText(unpriced)}`
            : ""}
          . <span className="answer-go">Size it yourself</span>
        </span>
      </Link>
    </li>
  );
}
