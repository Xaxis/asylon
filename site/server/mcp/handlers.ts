/**
 * What each MCP tool does, by name, given its input already parsed by zod (site/lib/mcp-tools.ts)
 * and the caller. Reads come from the same files the public pages read; writes go through the same
 * functions the portal's forms use, which audit them. Nothing here returns an address: members are
 * named by display name and id, and the audit log's addresses are masked.
 */
import "server-only";
import { type InputMap, POINT_SOURCES, plan, regionalInputsFor } from "@asylon/model";
import { choice } from "@/lib/choice";
import { siteData } from "@/lib/location";
import type { InputOf, ToolName } from "@/lib/mcp-tools";
import { toolsFor } from "@/lib/mcp-tools";
import { Decision } from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import { countries, pointReport } from "@/lib/point";
import { STATUS_LABEL } from "@/lib/proposals";
import { list, readJson } from "@/lib/repo";
import { roadmap } from "@/lib/roadmap";
import { SETTING_KEYS, valueWords } from "@/lib/settings";
import { sources, sourceUrl } from "@/lib/sources";
import { CRITERIA, CRITERION_IDS } from "@/lib/stages";
import { categoryLabel, DEFENSIBILITY, rangeText, SEVERITY, threats } from "@/lib/threats";
import { villageData } from "@/lib/village";
import {
  bindingWords,
  METHOD,
  pickWarnings,
  pickWords,
  roundState,
  type Tally,
  TIE_BREAK,
  tieWords,
} from "@/lib/vote";
import { decide as decideApplication, queue } from "../applications";
import { maskEmail } from "../auth/people";
import { pg } from "../db";
import {
  type Actor,
  allProposals,
  decide,
  myProposals,
  type Outcome,
  type Proposal,
  propose,
  withdraw,
} from "../proposals";
import { applySetting, readSettings } from "../settings";
import { closeDue, type Round, round, rounds } from "../vote";
import { waitingFor } from "../waiting";
import type { Caller } from "./caller";

/** A refusal the caller should read: answered as a tool error in plain words. */
export class Refusal extends Error {}

type Result = Record<string, unknown>;
type Handlers = { [N in ToolName]: (input: InputOf<N>, c: Caller) => Promise<Result> | Result };

const r2 = (x: number | null | undefined) =>
  typeof x === "number" && Number.isFinite(x) ? Math.round(x * 100) / 100 : null;

function actorOf(c: Caller): Actor {
  if (!c.token) throw new Refusal("Sign in first: send an access token as Authorization: Bearer.");
  return {
    memberId: c.token.memberId,
    actor: c.token.email ?? c.token.memberId,
    steward: c.token.steward,
    admin: c.token.admin,
    via: c.token.tokenName,
  };
}

function need(c: Caller, scope: "mine" | "propose" | "steward" | "admin") {
  if (!c.scopes.includes(scope))
    throw new Refusal(`This needs a token with the ${scope} scope, which this connection lacks.`);
}

function done<T>(o: Outcome<T>): T {
  if (!o.ok) throw new Refusal(o.reason);
  return o.value;
}

/** A proposal as its proposer, a steward or the admin sees it. */
const shown = (p: Proposal, c: Caller) => ({
  id: p.id,
  name: p.name,
  lat: p.lat,
  lon: p.lon,
  country: p.country,
  why: p.why,
  sources: p.sources,
  status: p.status,
  status_label: STATUS_LABEL[p.status],
  public_reason: p.public_reason || null,
  decision_note: p.decision_note || null,
  decided_at: p.decided_at?.toISOString() ?? null,
  featured_at: p.featured_at?.toISOString() ?? null,
  region_id: p.region_id,
  created_at: p.created_at.toISOString(),
  link: `${c.origin}/members/places`,
});

// Region research, data/sites/<group>.json, by region id.
type Research = Record<string, unknown>;
let researchCache: Map<string, Research> | undefined;
function regionResearch(id: string): Research | null {
  researchCache ??= new Map(
    list("data/sites", ".json")
      .filter((f) => !f.startsWith("countries-"))
      .flatMap((f) => readJson<Research[]>(`data/sites/${f}`).map((r) => [String(r.id), r])),
  );
  return researchCache.get(id) ?? null;
}

/** A research field as data/ holds it, cut to what an agent needs. */
function fieldOf(rec: Research | null, field: string) {
  const f = rec?.[field] as
    | { score?: number; value?: number; unit?: string; note?: string; sources?: string[] }
    | null
    | undefined;
  if (!f || typeof f !== "object") return null;
  return {
    field,
    ...(f.score !== undefined ? { score: f.score } : {}),
    ...(f.value !== undefined ? { value: f.value, unit: f.unit ?? null } : {}),
    note: f.note ?? null,
    sources: f.sources ?? [],
  };
}

const EMAIL = /[^\s@"]{1,64}@[^\s@"]{1,255}\.[a-z]{2,63}/gi;
/** Masks any address left in an audit entry's detail. */
function scrub(v: unknown): unknown {
  if (typeof v === "string") return v.replace(EMAIL, (m) => maskEmail(m));
  if (Array.isArray(v)) return v.map(scrub);
  if (v && typeof v === "object")
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scrub(x)]));
  return v;
}

export const HANDLERS: Handlers = {
  get_connection(_i, c) {
    const tools = toolsFor(c.scopes).map((t) => t.name);
    if (!c.token)
      return {
        signed_in: false,
        scopes: [],
        tools,
        note: `Signed out: the public read tools only. A member makes an access token on ${c.origin}/members/account and sends it as Authorization: Bearer.`,
      };
    const t = c.token;
    return {
      signed_in: true,
      member: { id: t.memberId, display_name: t.displayName || null },
      role: t.admin ? "founder (admin)" : t.steward ? "steward" : "member",
      token: { name: t.tokenName, expires_at: t.expiresAt.toISOString() },
      scopes: c.scopes,
      tools,
    };
  },

  list_regions(i, c) {
    const data = siteData();
    const words = (i.query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    const rows = data.regions
      .filter((r) => !i.country || r.country === i.country.toUpperCase())
      .filter((r) => !i.reaches_only || r.reaches)
      .filter((r) => words.every((w) => `${r.id} ${r.name}`.toLowerCase().includes(w)))
      .sort((a, b) =>
        i.order === "protection"
          ? (a.protection_rank ?? 999) - (b.protection_rank ?? 999) || a.rank - b.rank
          : a.rank - b.rank,
      );
    const limit = i.limit ?? 25;
    return {
      built: data.built,
      rule: data.rule,
      choice: data.choice,
      total: rows.length,
      regions: rows.slice(0, limit).map((r) => ({
        id: r.id,
        name: r.name,
        country: r.country,
        rank: r.rank,
        protection_rank: r.protection_rank,
        reaches: r.reaches,
        protection: r.resilience,
        practicality: r.feasibility,
        overall: r.overall,
        gated: r.gated,
        filled: r.filled,
        scores: r.scores,
        link: `${c.origin}/location/${r.id}`,
      })),
      ...(rows.length > limit ? { more: rows.length - limit } : {}),
    };
  },

  get_region(i, c) {
    const data = siteData();
    const r = data.regions.find((x) => x.id === i.id);
    if (!r) throw new Refusal(`There is no scored region ${i.id}. list_regions lists them.`);
    const rec = regionResearch(r.id);
    const country = countries().get(r.country) ?? null;
    return {
      id: r.id,
      name: r.name,
      country: r.country,
      point: { lat: r.lat, lon: r.lon },
      why_considered: r.why_considered,
      rank: r.rank,
      protection_rank: r.protection_rank,
      reaches: r.reaches,
      protection: r.resilience,
      practicality: r.feasibility,
      overall: r.overall,
      gated: r.gated,
      confidence: r.confidence,
      strengths: r.strengths,
      weaknesses: r.weaknesses,
      nearest_target: r.nearest_target,
      fallout_from: r.fallout_from,
      criteria: data.criteria.map((k) => {
        const src = POINT_SOURCES[k.id];
        const research = [
          ...(src?.kind === "region" ? src.research.map((f) => fieldOf(rec, f)) : []),
          ...(src?.kind === "country" ? src.fields.map((f) => fieldOf(country, f)) : []),
          ...(k.id === "privacy" ? [fieldOf(rec, "privacy_local")] : []),
        ].filter((x) => x !== null);
        return {
          id: k.id,
          label: k.label,
          axis: k.axis === "resilience" ? "protection" : "practicality",
          weight: k.weight,
          score: r.scores[k.id] ?? null,
          filled_with_median: r.filled.includes(k.id),
          rule: k.rule,
          basis: k.basis,
          ...(research.length ? { research } : {}),
        };
      }),
      link: `${c.origin}/location/${r.id}`,
    };
  },

  async get_choice(_i, c) {
    const data = siteData();
    // The same choice every public page shows: under the founder's settings, if any are in force.
    const ch = choice(await readSettings());
    const write = readJson<{
      decided?: string;
      note?: string;
      plan_people?: number;
      regions: {
        id: string;
        role: string;
        headline: string;
        why: unknown;
        against: unknown;
        next: unknown;
      }[];
    }>("data/site-choice.json");
    const name = (id: string) => ch.names[id] ?? data.regions.find((r) => r.id === id)?.name ?? id;
    const primary = ch.regions.find((r) => r.role === "primary");
    return {
      rule: ch.rule,
      rule_in_words:
        ch.rule === "protection"
          ? "Protection first, among the regions every founding household can reach: residency, foreign land and density at or above the floors."
          : "The balanced rule: the region in the top five under the most variants.",
      reach_floors: data.reach_floors,
      decided: write.decided ?? null,
      how_picked:
        ch.how === "pin"
          ? ch.chooser === "the founder"
            ? "The founder pinned these regions (get_settings says why)."
            : "The founding circle chose these regions by a binding vote (get_votes gives the count; get_settings says when)."
          : ch.how === "ranking"
            ? "The rule picked these under the founder's ranking settings (get_settings says which)."
            : "The research's own decision.",
      chosen_by: ch.how === "pin" ? ch.chooser : null,
      backups_from: ch.backupsFrom,
      people: ch.people,
      published_people: ch.publishedPeople,
      primary: primary ? { id: primary.id, name: name(primary.id), rank: primary.rank } : null,
      backups: ch.regions
        .filter((r) => r.role === "backup")
        .map((r) => ({ id: r.id, name: name(r.id), rank: r.rank })),
      research_decision: {
        primary: { id: ch.published.primary, name: name(ch.published.primary) },
        backups: ch.published.backups.map((id) => ({ id, name: name(id) })),
      },
      write_up: write.regions.map((w) => ({
        id: w.id,
        name: name(w.id),
        role: w.role,
        headline: w.headline,
        why: w.why,
        against: w.against,
        next: w.next,
      })),
      each_rule_picks: data.choices,
      variants: data.variants.map((v) => v.label),
      protection_variants: data.protection_variants.map((v) => v.label),
      link: `${c.origin}/location`,
    };
  },

  async get_votes(i, c) {
    // Count any round past its closing first, as the pages do: a reader never sees a stale "open".
    await closeDue("request", "now");
    const names = Object.fromEntries(siteData().regions.map((r) => [r.id, r.name]));
    const now = new Date();
    const brief = (r: Round) => ({
      round: r.id,
      state: roundState(r, now),
      opens_at: r.opens_at.toISOString(),
      closes_at: r.closes_at.toISOString(),
      closed_at: r.closed_at?.toISOString() ?? null,
      shortlist: r.shortlist.map((id) => ({ id, name: names[id] ?? id })),
      link: `${c.origin}/location/vote/${r.id}`,
    });
    if (i.round === undefined) {
      const all = await rounds();
      return {
        how_it_works: [
          "Every member at candidate, founding or resident when a round opens is on its roll and has one equal ballot. Other members may cast advisory ballots, counted and shown apart, never in the result.",
          "Only regions that pass the research's floors may be on a ballot: a vote weighs values and never overrules a floor.",
          "A member ranks as many regions as they like; regions left unranked are tied last. A ballot can be changed until the round closes.",
          METHOD,
          TIE_BREAK,
          "A round binds only if more than half the members on its roll cast a ballot. A binding result becomes the location.pin setting when the round closes, credited to the founding circle; the founder may change it afterwards, with a reason, and /location shows both.",
        ],
        source: "schulze2026method",
        rounds: all.map((r) => ({
          ...brief(r),
          result: r.result
            ? {
                binding: r.result.binding,
                turnout: r.result.turnout,
                roll: r.result.roll,
                in_words: bindingWords(r.result),
                pick: r.result.counted.ballots ? pickWords(r.result.pick, names) : null,
              }
            : null,
        })),
      };
    }
    const r = await round(i.round);
    if (!r) throw new Refusal(`There is no round ${i.round}.`);
    const res = r.result;
    if (!res)
      return { ...brief(r), result: null, note: "The count is published when the round closes." };
    const tally = (t: Tally) => ({
      ballots: t.ballots,
      order: t.order.map((id) => ({ id, name: names[id] ?? id })),
      level_with_the_one_above: t.decided.map((d) => !d),
      winners: t.winners,
      head_to_head: t.pairwise,
      strongest_paths: t.paths.map((row) =>
        row.map((p) => (p ? { support: p[0], opposition: p[1] } : null)),
      ),
      ledger_leaves: t.leaves,
    });
    return {
      ...brief(r),
      result: {
        method: res.method,
        candidates_in_order_of_the_matrices: res.candidates,
        roll: res.roll,
        turnout: res.turnout,
        binding: res.binding,
        in_words: bindingWords(res),
        pick: res.counted.ballots
          ? {
              primary: res.pick.primary,
              backups: res.pick.backups,
              in_words: pickWords(res.pick, names),
              warnings: pickWarnings(res.pick, siteData().regions),
              ties: tieWords(res.counted, names),
            }
          : null,
        settings_version: r.pin_version,
        counted: tally(res.counted),
        advisory: tally(res.advisory),
      },
    };
  },

  async get_settings(_i, c) {
    const s = await readSettings();
    if (!s.held)
      throw new Refusal(
        "The settings could not be read just now, so what is in force is unknown. Try again shortly.",
      );
    const names = choice(s).names;
    return {
      in_force: SETTING_KEYS.filter((k) => s.values[k] !== undefined).map((k) => {
        const v = s.versions[k];
        return {
          key: k,
          value: s.values[k],
          in_words: valueWords(k, s.values[k], names),
          reason: v?.reason ?? null,
          set_at: v?.setAt ?? null,
          set_by: v?.setBy ?? null,
          version: v?.id ?? null,
        };
      }),
      at_default: SETTING_KEYS.filter((k) => s.values[k] === undefined),
      link: `${c.origin}/location#settings`,
    };
  },

  get_source(i) {
    const s = sources().get(i.key);
    if (!s) throw new Refusal(`No source has the key ${i.key}.`);
    return { ...s, url: sourceUrl(s) ?? null };
  },

  list_threats(i, c) {
    return {
      threats: threats()
        .filter((t) => !i.category || t.category === i.category)
        .map((t) => ({
          id: t.id,
          name: t.name,
          category: categoryLabel(t.category),
          summary: t.summary,
          likelihood_25y: rangeText(t),
          severity: t.severity,
          severity_label: SEVERITY[t.severity] ?? null,
          defensibility: DEFENSIBILITY[t.defensibility.level]?.label ?? null,
          village_can_defend: t.defensibility.village_can_defend,
          village_can_soften: t.defensibility.village_can_soften,
          village_cannot_touch: t.defensibility.village_cannot_touch,
        })),
      link: `${c.origin}/threats`,
    };
  },

  get_threat(i, c) {
    const t = threats().find((x) => x.id === i.id);
    if (!t) throw new Refusal(`There is no threat ${i.id}. list_threats lists them.`);
    const { track: _track, ...rest } = t;
    return {
      ...rest,
      category_label: categoryLabel(t.category),
      likelihood_25y: rangeText(t),
      link: `${c.origin}/threats/${t.id}`,
    };
  },

  get_roadmap(_i, c) {
    const r = roadmap();
    return {
      note: r.note,
      phases: r.phases.map((p) => ({
        id: p.id,
        label: p.label,
        title: p.title,
        people: p.people,
        goal: p.goal,
        timing: p.timing,
        months_from_founding: p.start && p.end ? { start: p.start, end: p.end } : null,
        checklist: p.checklist,
        gates: p.gates,
      })),
      link: `${c.origin}/roadmap`,
    };
  },

  plan_village(i, c) {
    const v = villageData();
    const region = i.region ?? siteData().choice.primary;
    const climate = v.climates[region];
    if (!climate)
      throw new Refusal(`There is no climate for ${region}: it is not a scored region.`);
    const overrides = Object.entries(i.overrides ?? {});
    const unknown = overrides.filter(([id]) => !v.inputs[id]).map(([id]) => id);
    if (unknown.length)
      throw new Refusal(
        `The model reads no input named ${unknown.join(", ")}. Each driver in an answer names an input id.`,
      );
    const inputs: InputMap = { ...v.inputs };
    for (const [id, value] of overrides)
      inputs[id] = { ...inputs[id], value, low: value, high: value };
    let p: ReturnType<typeof plan>;
    try {
      p = plan(inputs, climate, { people: i.people, diet: i.diet ?? "plant" });
    } catch (e) {
      throw new Refusal(e instanceof Error ? e.message : "The model refused those values.");
    }
    const range = (x: { low: number; value: number; high: number }) => ({
      low: Math.round(x.low),
      value: Math.round(x.value),
      high: Math.round(x.high),
    });
    return {
      what_if: overrides.length > 0,
      label: overrides.length
        ? "A what-if: the published model with your overrides, not the published plan."
        : "The published model, as the site runs it.",
      overrides: overrides.map(([id, value]) => ({
        id,
        used: value,
        published: v.inputs[id],
      })),
      region: { id: region, name: v.regions.find((r) => r.id === region)?.name ?? region },
      people: p.people,
      diet: p.diet,
      currency: "USD",
      totals: {
        capex: range(p.totals.capex),
        opex_year: range(p.totals.opex_year),
        capex_per_person: range(p.totals.capex_per_person),
        opex_per_person_year: range(p.totals.opex_per_person_year),
      },
      land_acres: Object.fromEntries(
        Object.entries(p.land).map(([k, x]) => [
          k,
          { low: r2(x.low), value: r2(x.value), high: r2(x.high) },
        ]),
      ),
      systems: p.systems.map((s) => ({
        system: s.system,
        capex: range(s.capex),
        opex_year: range(s.opex_year),
        note: s.note,
      })),
      unpriced: p.unpriced,
      conditional: p.conditional.map((x) => ({ ...x, usd: range(x.usd) })),
      drivers: p.drivers,
      regional_inputs_standing_in: regionalInputsFor(climate).filter((b) => !climate.regional?.[b]),
      link: `${c.origin}/village`,
    };
  },

  model_point(i, c) {
    const r = pointReport(i);
    return { ...r, link: `${c.origin}/location` };
  },

  async propose_place(i, c) {
    need(c, "propose");
    const p = done(await propose(actorOf(c), i));
    return {
      proposal: shown(p, c),
      next: "It is waiting for the founder. Featured, it would appear on the public Location page with only what can be computed from its point; it is scored only once its research is written in the repository.",
    };
  },

  async waiting_for_me(_i, c) {
    need(c, "mine");
    const w = await waitingFor(actorOf(c).memberId);
    const at = (d: Date | null) => d?.toISOString() ?? null;
    return {
      proposals: w.proposals.map((p) => ({
        id: p.id,
        kind: p.kind,
        closes_at: at(p.closes_at),
        link: `${c.origin}/members/decisions/${p.id}`,
      })),
      vote: w.vote
        ? { round: w.vote.id, closes_at: at(w.vote.closes_at), link: `${c.origin}/members/vote` }
        : null,
      exchange: {
        waiting: w.entries.count,
        first_lapses_at: w.entries.count ? at(w.entries.lapses_at) : null,
        link: `${c.origin}/members/exchange`,
      },
      refresh: w.refresh.map((r) => ({
        reminder: r.id,
        name: r.label,
        state: r.state === "open" ? "may be open" : "due a refresh",
        lock_opens_about: at(r.opens_at),
        link: `${c.origin}/members/reminders#reminder-${r.id}`,
      })),
      messages: { unread: w.messages, link: `${c.origin}/members/messages` },
    };
  },

  async my_proposals(_i, c) {
    need(c, "propose");
    const rows = await myProposals(actorOf(c).memberId);
    return { proposals: rows.map((p) => shown(p, c)) };
  },

  async withdraw_proposal(i, c) {
    need(c, "propose");
    const p = done(await withdraw(actorOf(c), i.id, i.reason ?? ""));
    return { proposal: shown(p, c) };
  },

  async list_proposals(i, c) {
    need(c, "steward");
    const rows = await allProposals(i.status);
    return {
      proposals: rows.map((p) => ({
        ...shown(p, c),
        proposer: p.proposer_id
          ? { id: p.proposer_id, display_name: p.proposer_name }
          : { id: null, display_name: "A member no longer here" },
        computed: pointReport(p).computed.map((k) => ({
          id: k.id,
          label: k.label,
          score: k.score,
          from: k.from,
          ...(k.nearest_target ? { nearest_target: k.nearest_target } : {}),
        })),
        link: `${c.origin}/members/admin/candidates#${p.id}`,
      })),
    };
  },

  async feature_proposal(i, c) {
    need(c, "admin");
    const p = done(await decide(actorOf(c), i.id, "feature", { reason: i.reason }));
    return { proposal: shown(p, c), public_page: `${c.origin}/location#considering` };
  },

  async unfeature_proposal(i, c) {
    need(c, "admin");
    return {
      proposal: shown(done(await decide(actorOf(c), i.id, "unfeature", { note: i.reason })), c),
    };
  },

  async hand_to_research(i, c) {
    need(c, "admin");
    const p = done(await decide(actorOf(c), i.id, "research", { note: i.note }));
    return {
      proposal: shown(p, c),
      next: "Run scripts/pull-proposals.ts with DATABASE_URL to write it into data/proposals.json; research it in the repository like every other region (.claude/skills/verify/features/location.md).",
    };
  },

  async mark_scored(i, c) {
    need(c, "admin");
    const p = done(await decide(actorOf(c), i.id, "score", { regionId: i.region_id }));
    return { proposal: shown(p, c), region: `${c.origin}/location/${i.region_id}` };
  },

  async decline_proposal(i, c) {
    need(c, "admin");
    return {
      proposal: shown(done(await decide(actorOf(c), i.id, "decline", { note: i.reason })), c),
    };
  },

  async read_audit_log(i, c) {
    need(c, "admin");
    const rows = await pg()<
      {
        id: number;
        at: Date;
        actor: string | null;
        action: string;
        detail: Record<string, unknown> | null;
        member_id: string | null;
        display_name: string | null;
      }[]
    >`
      select a.id, a.at, a.actor, a.action, a.detail, m.id as member_id,
             nullif(m.display_name, '') as display_name
        from asylon.audit_log a left join asylon.members m on m.email = a.actor or m.id = a.actor
       ${i.action ? pg()`where starts_with(a.action, ${i.action})` : pg()``}
       order by a.at desc, a.id desc limit ${i.limit ?? 50}`;
    return {
      entries: rows.map((r) => ({
        at: r.at.toISOString(),
        action: r.action,
        by: r.member_id
          ? { member_id: r.member_id, display_name: r.display_name }
          : r.actor?.includes("@")
            ? { masked: maskEmail(r.actor) }
            : (r.actor ?? null),
        detail: scrub(r.detail),
      })),
    };
  },

  async list_applications(_i, c) {
    need(c, "steward");
    const p = pathway();
    const masked = (e: string | null) => (e ? maskEmail(e) : null);
    const items = await queue();
    return {
      rests_on: CRITERION_IDS.filter((k) => k !== "request").map((k) => ({
        id: k,
        text: CRITERIA[k],
      })),
      never_counts: p.never.text,
      applications: items.map(({ app, member, steps, events, history, earlier }) => ({
        id: app.id,
        applicant: { member_id: member.id, display_name: member.display_name, stage: member.stage },
        from_stage: app.from_stage,
        stage: app.stage,
        status: app.status,
        applied: app.created_at,
        reconsiders: app.reconsiders,
        answers: app.answers,
        steps: steps.map((q) => ({ step: q.title, done: q.done, have: q.have, need: q.need })),
        conversation: events.map((e) => ({
          at: e.at,
          role: e.role,
          kind: e.kind,
          message: e.message,
        })),
        earlier: earlier.map((x) => ({ ...x, decided_by: masked(x.decided_by) })),
        stage_history: history.map((h) => ({ ...h, by_email: masked(h.by_email) })),
      })),
      queue_page: `${c.origin}/members/stewards/applications`,
    };
  },

  async decide_application(i, c) {
    need(c, "steward");
    if (i.move === "ask" && i.criterion)
      throw new Refusal("A question names no criterion: leave criterion out when move is ask.");
    const d = Decision.safeParse(
      i.move === "ask"
        ? { move: i.move, note: i.note }
        : { move: i.move, criterion: i.criterion, note: i.note },
    );
    if (!d.success)
      throw new Refusal(d.error.issues[0]?.message ?? "That decision is not complete.");
    const r = await decideApplication(actorOf(c), i.id, d.data);
    if (!r.ok) throw new Refusal(r.message);
    return {
      decided: true,
      said: r.message,
      mail: r.mail ?? "sent",
      queue_page: `${c.origin}/members/stewards/applications`,
    };
  },

  async save_setting(i, c) {
    need(c, "admin");
    const r = await applySetting(actorOf(c), i.key, i.value, i.reason);
    if (!r.ok) throw new Refusal(r.message);
    return {
      saved: true,
      version: r.version,
      message: r.message,
      public_page: `${c.origin}/location#settings`,
    };
  },
};
