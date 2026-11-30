// What the site is called and where it lives. Every canonical link, the sitemap and the share card
// use SITE.url.
export const SITE = {
  name: "Asylon",
  url: "https://asylon.space",
  domain: "asylon.space",
  tagline: "A village no outside power, human or machine, can seize.",
  description:
    "An open, sourced plan for a self-sustaining village of 10 to 100 people, built to be as safe as practical from the end games of advanced AI, from pandemics and from large-scale destruction. The threats, the place, the infrastructure, the path to join, and a members portal with Bitcoin-anchored agreements.",
  repo: "https://github.com/Xaxis/asylon",
  started: "2026-11-30",
};

/** The header's links, in order. */
export const NAV = [
  { href: "/threats", label: "Threats" },
  { href: "/location", label: "Location" },
  { href: "/village", label: "Village" },
  { href: "/roadmap", label: "Roadmap" },
  { href: "/charter", label: "Charter" },
  { href: "/treasury", label: "Treasury" },
  { href: "/research", label: "Research" },
] as const;

/** A file in the repository, on GitHub. */
export function repoLink(file: string): string {
  return `${SITE.repo}/blob/main/${file}`;
}
