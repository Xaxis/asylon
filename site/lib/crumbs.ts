/**
 * Breadcrumb trails: the way back up from a page below a section's own page. The public site's
 * sections are the header's, and the ledger, which the footer lists; the portal's are its side
 * navigation's, under Members. A section's own page, the home page, the portal's overview and a
 * page straight under either of those have no trail: the header, the side navigation or the logo
 * already lead back.
 *
 * Each crumb above the page links to a page, or to the part of its section's page that lists it
 * (a threat's field, a write-up's group, a contract's phase); the page itself is named, never
 * linked. Names are the pages' own titles, the navigations' names for them, or the data's, never a
 * slug, and shortened only where the name carries an aside. The trail stands where the page's
 * eyebrow would and carries what it said, so a page has one or the other (components/PageHead.tsx).
 * Pure, so the tests hold every kind of page to its trail.
 */
import { ADMIN_LINK, ADMIN_NAV, MEMBERS_NAV, type NavItem, STEWARDS_NAV } from "./portal-nav.ts";
import { NAV, SITE } from "./site.ts";
import { slug } from "./slug.ts";
import { regionShortName } from "./text.ts";

export interface Crumb {
  name: string;
  href: string;
}

/** The pages above this one, from the top, each a link; and this page's own name. */
export interface Trail {
  up: readonly Crumb[];
  here: string;
}

const crumb = ({ href, label }: NavItem): Crumb => ({ name: label, href });

function section(href: (typeof NAV)[number]["href"]): Crumb {
  const item = NAV.find((n) => n.href === href);
  if (!item) throw new Error(`${href} is not in the header's navigation`);
  return crumb(item);
}

function portal(items: readonly NavItem[], href: string): Crumb {
  const item = items.find((n) => n.href === href);
  if (!item) throw new Error(`${href} is not in the portal's navigation`);
  return crumb(item);
}

/** The ledger is a section the footer lists, not the header. Its page's own title. */
const LEDGER: Crumb = { name: "Public ledger", href: "/ledger" };
/** The circle's decisions, under the ledger. */
const DECISIONS: Crumb = { name: "Decisions of the circle", href: "/ledger/decisions" };
/** The portal's overview, named as the header's button and the page's title name it. */
const MEMBERS: Crumb = { name: "Members", href: "/members" };
const ADMIN: Crumb[] = [MEMBERS, crumb(ADMIN_LINK)];

/**
 * A name without its asides: what is in brackets, and what follows a colon ("Nuclear winter
 * (abrupt sunlight reduction after nuclear war)" reads "Nuclear winter", "Village treasury:
 * decaying multisig with recovery" reads "Village treasury"). Commas stay: in these names they join
 * the things named ("Floods, landslides and fjord waves").
 */
export function withoutAsides(name: string): string {
  return (
    name
      .replace(/\s*\([^)]*\)/g, "")
      .split(":")[0]
      ?.trim() || name
  );
}

/** A document's name without its draft ("Charter, draft 2" reads "Charter"): the page says which. */
export const documentName = (title: string): string => title.replace(/,\s*draft \d+$/i, "");

/** Where each section's page lists a part of it. The pages give these ids to those parts. */
export const fieldAnchor = (category: string): string => `field-${category}`;
export const groupAnchor = (group: string): string => `group-${slug(group)}`;
export const phaseAnchor = (phase: number): string => `phase-${phase}`;
/** The founding circle's vote, on /location. */
export const VOTE_ANCHOR = "vote";

export const trails = {
  /** /threats/<id>: Threats, its field in the table of every threat, the threat. */
  threat: (t: { name: string; category: string }, field: string): Trail => ({
    up: [section("/threats"), { name: field, href: `/threats#${fieldAnchor(t.category)}` }],
    here: withoutAsides(t.name),
  }),
  /** /location/<id>. */
  region: (r: { name: string }): Trail => ({
    up: [section("/location")],
    here: regionShortName(r.name),
  }),
  parcel: { up: [section("/location")], here: "Parcel checklist" } satisfies Trail,
  /** /location/vote/<n>: one round of the founding circle's vote, under its section on /location. */
  voteRound: (n: number): Trail => ({
    up: [
      section("/location"),
      { name: "The founding circle's vote", href: `/location#${VOTE_ANCHOR}` },
    ],
    here: `Round ${n}`,
  }),
  phase0: { up: [section("/roadmap")], here: "Phase 0" } satisfies Trail,
  skills: { up: [section("/roadmap")], here: "Skills" } satisfies Trail,
  /** /charter/<doc>: the documents beside the charter. */
  charterDoc: (d: { title: string }): Trail => ({
    up: [section("/charter")],
    here: documentName(d.title),
  }),
  /** /treasury/<id>: Treasury, the contract's phase in the list of every arrangement, the contract. */
  contract: (c: { name: string; phase: number }, phase: string): Trail => ({
    up: [section("/treasury"), { name: phase, href: `/treasury#${phaseAnchor(c.phase)}` }],
    here: withoutAsides(c.name),
  }),
  lab: { up: [section("/treasury")], here: "Try the contracts" } satisfies Trail,
  watch: { up: [section("/treasury")], here: "Watch a contract" } satisfies Trail,
  check: { up: [section("/treasury")], here: "Check a spend" } satisfies Trail,
  escrow: { up: [section("/treasury")], here: "Close an escrow round" } satisfies Trail,
  /** /research/<slug>: Research, the write-up's group on the research page, the write-up. */
  research: (d: { title: string; group: string }): Trail => ({
    up: [section("/research"), { name: d.group, href: `/research#${groupAnchor(d.group)}` }],
    here: d.title,
  }),
  receipt: { up: [LEDGER], here: "Check a receipt" } satisfies Trail,
  /** /ledger/decisions: the circle's decisions, which the charter writes in the Register. */
  decisions: { up: [LEDGER], here: DECISIONS.name } satisfies Trail,
  /** /ledger/decisions/<n>: one proposal and what the circle decided. */
  decision: (n: number): Trail => ({ up: [LEDGER, DECISIONS], here: `Proposal ${n}` }),
  /** /members/decisions/<n>: one proposal, where the roll answers it. */
  memberDecision: (n: number): Trail => ({
    up: [MEMBERS, portal(MEMBERS_NAV, "/members/decisions")],
    here: `Proposal ${n}`,
  }),

  /** /members/parcels/<id>: a farm the circle has shortlisted, and what its checks found. */
  memberParcel: (name: string): Trail => ({
    up: [MEMBERS, portal(MEMBERS_NAV, "/members/parcels")],
    here: name,
  }),

  /** /members/agreements/<id>: the document a member reads and signs. */
  agreement: (d: { title: string }): Trail => ({
    up: [MEMBERS, portal(MEMBERS_NAV, "/members/agreements")],
    here: documentName(d.title),
  }),
  connect: {
    up: [MEMBERS, portal(MEMBERS_NAV, "/members/account")],
    here: "Connect an assistant",
  } satisfies Trail,
  /** /members/account/connect/authorize: where a member approves an app that signs them in. */
  authorize: {
    up: [
      MEMBERS,
      portal(MEMBERS_NAV, "/members/account"),
      { name: "Connect an assistant", href: "/members/account/connect" },
    ],
    here: "Approve an app",
  } satisfies Trail,
  stewardQueue: { up: [MEMBERS, crumb(STEWARDS_NAV)], here: "Applications" } satisfies Trail,
  /** /members/stewards/messages: every member's conversation with the stewards. */
  stewardMessages: { up: [MEMBERS, crumb(STEWARDS_NAV)], here: "Messages" } satisfies Trail,
  /** /members/stewards/messages/<id>: one member's conversation, under the stewards' messages. */
  stewardConversation: (name: string): Trail => ({
    up: [MEMBERS, crumb(STEWARDS_NAV), { name: "Messages", href: "/members/stewards/messages" }],
    here: name,
  }),
  /** A section of the admin panel, named as the panel's own navigation names it. */
  admin: (href: string): Trail => {
    if (href === ADMIN_LINK.href) throw new Error("the admin overview is a section's own page");
    return { up: ADMIN, here: portal(ADMIN_NAV, href).name };
  },
  /** /members/admin/members/<id>: one member's record, under the admin's list of members. */
  adminMember: (m: { display_name: string | null }): Trail => ({
    up: [...ADMIN, portal(ADMIN_NAV, "/members/admin/members")],
    here: m.display_name || "No name yet",
  }),
};

/**
 * The trail as schema.org's BreadcrumbList, for search engines: every crumb above the page with
 * its address on the site, then the page itself, which needs none.
 */
export function breadcrumbList(trail: Trail) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      ...trail.up.map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: c.name,
        item: new URL(c.href, SITE.url).href,
      })),
      { "@type": "ListItem", position: trail.up.length + 1, name: trail.here },
    ],
  };
}
