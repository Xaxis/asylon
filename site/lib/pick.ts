/**
 * Which regions the site shows as chosen, under the founder's settings: the founder's own pin if
 * there is one, else the published rule's pick under the founder's ranking settings, else the
 * research's published choice. Pure, so the tests can hold it to that order; site/lib/choice.ts
 * adds the write-ups and the model's figures.
 */
import {
  chooseUnder,
  type RankedUnder,
  type RegionToRank,
  type ThreatForWeights,
} from "@asylon/model";
import {
  type InForce,
  peopleSentence,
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
  published: Published;
  /** The ranking under the founder's ranking settings; null when the published ranking holds. */
  under: {
    ranked: RankedUnder[];
    weights: Record<string, number>;
    choice: { primary: string; backups: string[] };
  } | null;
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
  if (pin) return { how: "pin", primary: pin.primary, backups: [...pin.backups], published, under };
  if (under)
    return {
      how: "ranking",
      primary: under.choice.primary,
      backups: under.choice.backups,
      published,
      under,
    };
  return { how: "published", ...published, published, under: null };
}

/** What a page says beside the chosen regions when a setting is in force, in plain sentences. */
export interface Notices {
  /** "Chosen by the founder: ..." or "Ranked with the founder's weighting: ...". */
  choice: string | null;
  /** "The research's own rule picks ...", whenever `choice` is said. */
  rule: string | null;
  /** "Planned for 50 people, the founder's choice; ..." */
  people: string | null;
}

export const NO_NOTICES: Notices = { choice: null, rule: null, people: null };

/**
 * The sentences for the settings in force. Only what the database validly held is said: with the
 * published defaults (or the fallback when it could not be read) there is nothing to say.
 */
export function notices(
  p: Picked,
  s: InForce,
  names: Record<string, string>,
  publishedPeople: number,
): Notices {
  if (!s.held) return NO_NOTICES;
  const pin = s.values["location.pin"];
  const ranking = s.values["location.ranking"];
  const choice = pin ? pinSentence(pin) : ranking ? rankingSentence(ranking, names) : null;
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
