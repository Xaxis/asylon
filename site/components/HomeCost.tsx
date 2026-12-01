import { plan } from "@asylon/model";
import Link from "next/link";
import type { Choice } from "@/lib/choice";
import { usd } from "@/lib/format";
import { villageData } from "@/lib/village";

/**
 * Home's answer to "what does it cost": the build cost a person, from the capacity model's plan
 * for the planned size in the chosen region on the plant diet, the default /village shows. One
 * piece on its own, so a household money model can take its place.
 */
export function HomeCost({ c }: { c: Choice }) {
  const primary = c.regions.find((r) => r.role === "primary");
  const v = villageData();
  const climate = primary ? v.climates[primary.id] : undefined;
  if (!climate) return null;
  const each = plan(v.inputs, climate, { people: c.people, diet: "plant" }).totals.capex_per_person;
  return (
    <li>
      <Link className="answer" href="/village">
        <span className="answer-q">What it costs</span>
        <span className="answer-a">{usd(each.value)} a person</span>
        <span className="answer-note">
          To build a village of {c.people}, from {usd(each.low)} to {usd(each.high)}.{" "}
          <span className="answer-go">Size it yourself</span>
        </span>
      </Link>
    </li>
  );
}
