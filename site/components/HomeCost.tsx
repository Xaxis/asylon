import { plan } from "@asylon/model";
import Link from "next/link";
import type { Choice } from "@/lib/choice";
import { usd } from "@/lib/format";
import { countryOf, pricedThere, standingIn } from "@/lib/regional";
import { listText } from "@/lib/text";
import { villageData } from "@/lib/village";

/**
 * Home's answer to "what does it cost": the build cost a person, from the capacity model's plan
 * for the planned size in the chosen region on the plant diet, the default /village shows. It is
 * computed here rather than read from data/derived/plan.json, so a region or size the founder sets
 * is costed too. One piece on its own, so a household money model can take its place.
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
