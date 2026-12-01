import Link from "next/link";
import { choice } from "@/lib/choice";
import { usd } from "@/lib/format";
import { villageData } from "@/lib/village";

/**
 * Home's answer to "what does it cost": the build cost a person, read from the capacity model's
 * plan for the planned size in the chosen region (data/derived/plan.json), the default /village
 * shows. One piece on its own, so a household money model can take its place.
 */
export function HomeCost() {
  const c = choice();
  const primary = c.regions.find((r) => r.role === "primary");
  const p = villageData().plans.find(
    (x) => x.people === c.people && x.diet === "plant" && x.region === primary?.id,
  );
  if (!p) return null;
  const each = p.totals.capex_per_person;
  return (
    <li>
      <Link className="answer" href="/village">
        <span className="answer-q">What it costs</span>
        <span className="answer-a">{usd(each.value)} a person</span>
        <span className="answer-note">
          To build a village of {p.people}, from {usd(each.low)} to {usd(each.high)}.{" "}
          <span className="answer-go">Size it yourself</span>
        </span>
      </Link>
    </li>
  );
}
