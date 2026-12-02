/**
 * Which regions the site shows as chosen, under the founder's settings: the founder's own pin if
 * there is one, else the rule's pick under the founder's ranking settings, else the research's
 * decision. Pure and free of server imports, so the tests hold it to that order and the ranking
 * explorer shows the same pick in the browser; site/lib/choice.ts adds the write-ups and the
 * model's figures.
 */
import { chooseUnder, type RegionToRank, type ThreatForWeights } from "@asylon/model";
import {
  type InForce,
  peopleSentence,
  pinChooser,
  pinSentence,
  rankingSentence,
  type Settings,
} from "./settings.ts";

/** The research's own choice: the rule's primary, and the backups the write-up names. */
export interface Published {
  primary: string;
  backups: string[];
}

export interface Picked {
  /** pin: the founder chose the regions; ranking: the rule picked under the founder's ranking. */
  how: "published" | "ranking" | "pin";
  primary: string;
  backups: string[];
  /** research: the backups the research names; rule: the rule's next picks; founder: the pin's. */
  backupsFrom: "research" | "rule" | "founder";
  published: Published;
  /** The ranking under the founder's ranking settings; null when the published ranking holds. */
  under: ReturnType<typeof chooseUnder> | null;
}

/**
 * The regions the rule picks under ranking settings. The rule picks the primary. The backups stay
 * the research's while the primary is still the research's and neither backup is left out, since
 * they were named for the ways that primary could fail; otherwise they are the rule's next picks
 * from other countries.
 */
export function underRanking(
  choice: { primary: string; backups: string[] },
  published: Published,
  exclude: readonly string[] = [],
): Pick<Picked, "primary" | "backups" | "backupsFrom"> {
  const keep =
    choice.primary === published.primary && !published.backups.some((b) => exclude.includes(b));
  return keep
    ? { primary: choice.primary, backups: [...published.backups], backupsFrom: "research" }
    : { primary: choice.primary, backups: [...choice.backups], backupsFrom: "rule" };
}

export function pick(
  regions: RegionToRank[],
  threats: ThreatForWeights[],
  published: Published,
  values: Settings,
): Picked {
  const ranking = values["location.ranking"];
  const under = ranking ? chooseUnder(regions, threats, ranking) : null;
  const pin = values["location.pin"];
  if (pin)
    return {
      how: "pin",
      primary: pin.primary,
      backups: [...pin.backups],
      backupsFrom: "founder",
      published,
      under,
    };
  if (under)
    return {
      how: "ranking",
      ...underRanking(under.choice, published, ranking?.exclude),
      published,
      under,
    };
  return {
    how: "published",
    primary: published.primary,
    backups: [...published.backups],
    backupsFrom: "research",
    published,
    under: null,
  };
}

/** What a page says beside the chosen regions when a setting is in force, in plain sentences. */
export interface Notices {
  /** "Chosen by the founder: ...", "Chosen by the founding circle: ..." or "Ranked with the founder's weighting: ...". */
  choice: string | null;
  /** "The research's own rule picks ...", whenever `choice` is said. */
  rule: string | null;
  /** "Planned for 50 people, the founder's choice; ..." */
  people: string | null;
}

export const NO_NOTICES: Notices = { choice: null, rule: null, people: null };

/**
 * The sentences for the settings in force. Only what the database validly held is in `s.values`
 * (site/lib/settings.ts fromRows and loadSettings): with the published defaults, or the fallback
 * when it could not be read, there is nothing to say.
 */
export function notices(
  p: Picked,
  s: InForce,
  names: Record<string, string>,
  publishedPeople: number,
): Notices {
  const pin = s.values["location.pin"];
  const ranking = s.values["location.ranking"];
  const choice = pin
    ? pinSentence(pin, pinChooser(s))
    : ranking
      ? rankingSentence(ranking, names)
      : null;
  const people = s.values["plan.people"];
  return {
    choice,
    rule: choice
      ? p.primary === p.published.primary
        ? `The research's own rule picks ${names[p.published.primary] ?? p.published.primary} too.`
        : `The research's own rule picks ${names[p.published.primary] ?? p.published.primary}.`
      : null,
    people: people !== undefined ? peopleSentence(people, publishedPeople) : null,
  };
}
