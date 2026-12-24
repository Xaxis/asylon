// The breadcrumb trail each kind of page gets: what it names, from the real data, and where each
// crumb above the page leads. A page's own name is never a slug, and every link up is a real page.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { breadcrumbList, documentName, type Trail, trails, withoutAsides } from "../lib/crumbs.ts";
import { ADMIN_NAV } from "../lib/portal-nav.ts";

const root = new URL("../../", import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), "utf8");
const json = (p: string) => JSON.parse(read(p));

/** A trail as it reads, "Threats / Advanced AI / ...", and where each crumb above the page leads. */
const reads = (t: Trail) => [...t.up.map((c) => c.name), t.here].join(" / ");
const leads = (t: Trail) => t.up.map((c) => c.href);

const threats = readdirSync(new URL("data/threats/", root))
  .filter((f) => f.endsWith(".json"))
  .flatMap((f) => json(`data/threats/${f}`) as { id: string; name: string; category: string }[]);
const regions = (json("data/derived/sites.json") as { regions: { id: string; name: string }[] })
  .regions;
const contracts = json("data/contracts.json") as { id: string; name: string; phase: number }[];
/** Each document's title, as its newest version's front matter gives it. */
const documents = readdirSync(new URL("agreements/", root)).map((id) => {
  const latest = readdirSync(new URL(`agreements/${id}/`, root))
    .filter((f) => /^v\d+\.md$/.test(f))
    .sort((a, b) => Number(a.slice(1, -3)) - Number(b.slice(1, -3)))
    .at(-1);
  const title = /^title:\s*(.+)$/m.exec(read(`agreements/${id}/${latest}`))?.[1]?.trim();
  assert.ok(title, `agreements/${id}/${latest} has a title`);
  return { id, title };
});
const titleOf = (doc: string) => /^#\s+(.+)$/m.exec(read(`research/${doc}.md`))?.[1]?.trim() ?? "";

test("a threat: its field in the table of every threat, then its name without the aside", () => {
  const t = threats.find((x) => x.id === "ai-labor-displacement");
  assert.ok(t);
  const trail = trails.threat(t, "Advanced AI");
  assert.equal(reads(trail), "Threats / Advanced AI / Mass economic displacement from AI");
  assert.deepEqual(leads(trail), ["/threats", "/threats#field-ai"]);
  const winter = threats.find((x) => x.id === "nuclear-winter");
  assert.ok(winter);
  assert.equal(trails.threat(winter, "Climate").here, "Nuclear winter");
  for (const x of threats) {
    const here = trails.threat(x, "Field").here;
    assert.ok(here.length > 0 && here !== x.id && !/[()]/.test(here), `${x.id} reads "${here}"`);
  }
});

test("a region: Location, then the region's short name", () => {
  const name = (id: string) => trails.region(regions.find((r) => r.id === id) ?? { name: "" });
  assert.equal(reads(name("uy-sierras")), "Location / Uruguay interior hills");
  assert.equal(reads(name("nz-west-coast")), "Location / West Coast");
  assert.deepEqual(leads(name("uy-sierras")), ["/location"]);
  for (const r of regions) {
    const here = trails.region(r).here;
    assert.ok(here.length > 0 && here !== r.id && !/[(),]/.test(here), `${r.id} reads "${here}"`);
  }
});

test("the pages under Location, Roadmap, Treasury and the ledger", () => {
  assert.equal(reads(trails.parcel), "Location / Parcel checklist");
  assert.equal(reads(trails.phase0), "Roadmap / Phase 0");
  assert.equal(reads(trails.skills), "Roadmap / Skills");
  assert.equal(reads(trails.lab), "Treasury / Try the contracts");
  assert.equal(reads(trails.receipt), "Public ledger / Check a receipt");
  assert.deepEqual(leads(trails.parcel), ["/location"]);
  assert.deepEqual(leads(trails.skills), ["/roadmap"]);
  assert.deepEqual(leads(trails.lab), ["/treasury"]);
  assert.deepEqual(leads(trails.receipt), ["/ledger"]);
  assert.equal(reads(trails.voteRound(3)), "Location / The founding circle's vote / Round 3");
  assert.deepEqual(leads(trails.voteRound(3)), ["/location", "/location#vote"]);
  assert.equal(reads(trails.decisions), "Public ledger / Decisions of the circle");
  assert.equal(reads(trails.decision(4)), "Public ledger / Decisions of the circle / Proposal 4");
  assert.deepEqual(leads(trails.decision(4)), ["/ledger", "/ledger/decisions"]);
  assert.equal(reads(trails.memberDecision(4)), "Members / Decisions / Proposal 4");
  assert.deepEqual(leads(trails.memberDecision(4)), ["/members", "/members/decisions"]);
  assert.equal(
    reads(trails.memberParcel("98.3 ha, Carapé")),
    "Members / Parcels / 98.3 ha, Carapé",
  );
  assert.deepEqual(leads(trails.memberParcel("x")), ["/members", "/members/parcels"]);
});

test("a charter document: Charter, then its title without the draft", () => {
  const doc = (id: string) => documents.find((d) => d.id === id) ?? { title: "" };
  assert.equal(reads(trails.charterDoc(doc("founding-fund"))), "Charter / Founding fund agreement");
  assert.equal(reads(trails.charterDoc(doc("code-of-conduct"))), "Charter / Code of conduct");
  assert.deepEqual(leads(trails.charterDoc(doc("escrow"))), ["/charter"]);
  for (const d of documents) assert.doesNotMatch(trails.charterDoc(d).here, /draft/i, d.id);
});

test("a contract: Treasury, its phase in the list of every arrangement, then its name", () => {
  const c = (id: string) => contracts.find((x) => x.id === id) ?? { name: "", phase: 0 };
  const treasury = trails.contract(c("treasury"), "Phase 1");
  assert.equal(reads(treasury), "Treasury / Phase 1 / Village treasury");
  assert.deepEqual(leads(treasury), ["/treasury", "/treasury#phase-1"]);
  assert.equal(trails.contract(c("inheritance"), "Phase 0").here, "Inheritance and succession");
  assert.equal(trails.contract(c("fedimint-pilot"), "Phase 3").here, "Internal e-cash pilot");
  for (const x of contracts) {
    const here = trails.contract(x, "Phase").here;
    assert.ok(here.length > 0 && here !== x.id && !/[():]/.test(here), `${x.id} reads "${here}"`);
  }
});

test("a write-up: Research, its group on the research page, then its whole title", () => {
  const title = titleOf("threats/nuclear-grid");
  const trail = trails.research({ title, group: "Threats" });
  assert.equal(
    reads(trail),
    "Research / Threats / Nuclear war, electromagnetic pulse, solar storms and grid collapse",
  );
  assert.deepEqual(leads(trail), ["/research", "/research#group-threats"]);
  assert.equal(
    leads(trails.research({ title, group: "Law and money" }))[1],
    "/research#group-law-and-money",
  );
});

test("the portal: Members, the side navigation's section, then the page", () => {
  const charter = documents.find((d) => d.id === "charter");
  assert.ok(charter);
  assert.equal(reads(trails.agreement(charter)), "Members / Agreements / Charter");
  assert.deepEqual(leads(trails.agreement(charter)), ["/members", "/members/agreements"]);
  assert.equal(reads(trails.connect), "Members / Account / Connect an assistant");
  assert.deepEqual(leads(trails.connect), ["/members", "/members/account"]);
  assert.equal(
    reads(trails.authorize),
    "Members / Account / Connect an assistant / Approve an app",
  );
  assert.deepEqual(leads(trails.authorize), [
    "/members",
    "/members/account",
    "/members/account/connect",
  ]);
  assert.equal(reads(trails.stewardQueue), "Members / Stewards / Applications");
  assert.deepEqual(leads(trails.stewardQueue), ["/members", "/members/stewards"]);
  assert.equal(reads(trails.stewardMessages), "Members / Stewards / Messages");
  const talk = trails.stewardConversation("Ada Lovelace");
  assert.equal(reads(talk), "Members / Stewards / Messages / Ada Lovelace");
  assert.deepEqual(leads(talk), ["/members", "/members/stewards", "/members/stewards/messages"]);
});

test("the admin panel: Members, Admin, then the section as the panel's navigation names it", () => {
  assert.equal(reads(trails.admin("/members/admin/settings")), "Members / Admin / Settings");
  assert.deepEqual(leads(trails.admin("/members/admin/settings")), ["/members", "/members/admin"]);
  for (const { href, label } of ADMIN_NAV.slice(1)) assert.equal(trails.admin(href).here, label);
  // The overview is the section's own page, and a page the panel does not list has no name.
  assert.throws(() => trails.admin("/members/admin"));
  assert.throws(() => trails.admin("/members/admin/nowhere"));
  const named = trails.adminMember({ display_name: "Ada Lovelace" });
  assert.equal(reads(named), "Members / Admin / Members / Ada Lovelace");
  assert.deepEqual(leads(named), ["/members", "/members/admin", "/members/admin/members"]);
  assert.equal(trails.adminMember({ display_name: null }).here, "No name yet");
  assert.equal(trails.adminMember({ display_name: "" }).here, "No name yet");
});

test("every crumb above a page leads to a page the site has", () => {
  const all: Trail[] = [
    trails.threat(threats[0] ?? { name: "", category: "" }, "Field"),
    trails.region(regions[0] ?? { name: "" }),
    trails.parcel,
    trails.voteRound(1),
    trails.phase0,
    trails.skills,
    trails.charterDoc(documents[0] ?? { title: "" }),
    trails.contract(contracts[0] ?? { name: "", phase: 0 }, "Phase"),
    trails.lab,
    trails.research({ title: "Title", group: "Threats" }),
    trails.receipt,
    trails.agreement(documents[0] ?? { title: "" }),
    trails.connect,
    trails.authorize,
    trails.stewardQueue,
    trails.stewardConversation("Name"),
    trails.admin("/members/admin/audit"),
    trails.adminMember({ display_name: null }),
  ];
  const app = new URL("site/app/", root);
  const page = (path: string) =>
    ["(site)", "(portal)"].some((g) => existsSync(new URL(`${g}${path}/page.tsx`, app)));
  for (const t of all)
    for (const c of t.up) assert.ok(page(c.href.split("#")[0] ?? ""), `${c.href} is a page`);
});

test("the trail as schema.org data: each crumb's address on the site, then the page itself", () => {
  const data = breadcrumbList(trails.contract({ name: "Dues and fees", phase: 1 }, "Phase 1"));
  assert.deepEqual(data, {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Treasury", item: "https://asylon.space/treasury" },
      {
        "@type": "ListItem",
        position: 2,
        name: "Phase 1",
        item: "https://asylon.space/treasury#phase-1",
      },
      { "@type": "ListItem", position: 3, name: "Dues and fees" },
    ],
  });
});

test("names lose only their asides", () => {
  assert.equal(
    withoutAsides("Floods, landslides and fjord waves"),
    "Floods, landslides and fjord waves",
  );
  assert.equal(
    withoutAsides("Long-term reserve: higher threshold, longer delay"),
    "Long-term reserve",
  );
  assert.equal(
    withoutAsides("High-altitude electromagnetic pulse (HEMP)"),
    "High-altitude electromagnetic pulse",
  );
  assert.equal(documentName("Capital escrow agreement, draft 1"), "Capital escrow agreement");
  assert.equal(documentName("Letter of intent"), "Letter of intent");
});
