import type { MetadataRoute } from "next";
import { contracts, registerDocs } from "@/lib/agreements";
import { siteData } from "@/lib/location";
import { researchDocs } from "@/lib/research";
import { SITE } from "@/lib/site";
import { threats } from "@/lib/threats";

/** Every public page. The portal, sign-in and API are left out. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    "",
    "/threats",
    "/location",
    "/village",
    "/roadmap",
    "/roadmap/phase-0",
    "/roadmap/skills",
    "/location/parcel",
    "/summary",
    "/charter",
    "/treasury",
    "/treasury/lab",
    "/treasury/watch",
    "/treasury/check",
    "/treasury/escrow",
    "/ledger",
    "/ledger/verify",
    "/ledger/decisions",
    "/research",
    "/decisions",
    "/join",
    "/privacy",
    ...threats().map((t) => `/threats/${t.id}`),
    ...siteData().regions.map((r) => `/location/${r.id}`),
    ...researchDocs().map((d) => `/research/${d.slug}`),
    ...contracts().map((c) => `/treasury/${c.id}`),
    ...registerDocs()
      .filter((d) => d.id !== "charter" && d.kind !== "privacy")
      .map((d) => `/charter/${d.id}`),
  ];
  return pages.map((p) => ({ url: `${SITE.url}${p}` }));
}
