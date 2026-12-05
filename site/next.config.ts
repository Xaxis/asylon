import path from "node:path";
import type { NextConfig } from "next";

// The repository root: the site reads research/ and data/ from it at build time, and it holds the
// workspace lockfile.
const repoRoot = path.join(import.meta.dirname, "..");
const dev = process.env.NODE_ENV === "development";
// Upgrading requests to https, and pinning it with HSTS, is right only where the site is served
// over https. A production build checked on http://localhost would otherwise break its own links.
// Unset means the real site, so the default is the secure one.
const https = !(process.env.PUBLIC_ORIGIN ?? "https:").startsWith("http:");

// Public pages are prerendered and take no input, so their policy cannot carry a per-request nonce:
// Next inlines its hydration data, so scripts allow 'unsafe-inline', and files only from this
// origin and Overlook (below). The
// members portal and sign-in are rendered per request and get a nonce policy from proxy.ts
// instead; two policies on one response would both apply, so the static one skips those paths.
// Public pages load Overlook's visit counter (components/VisitCounter.tsx), the founder's own
// analytics: its script comes from there and reports there, so it is allowed in script-src and
// connect-src and nowhere else. The portal's policy (proxy.ts) never allows it. The contract lab
// (/treasury/lab) and the watch page (/treasury/watch) also talk to the public test networks'
// explorers, from the visitor's browser; no other page may connect anywhere but this origin and
// Overlook.
const COUNTER = "https://overlook.technology";
const LAB_CONNECT = "https://mutinynet.com https://mempool.space";
const staticCsp = (connect: string) =>
  [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${COUNTER}${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self' ${COUNTER}${connect}${dev ? " ws: wss:" : ""}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(https && !dev ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
const STATIC_CSP = staticCsp("");
const LAB_CSP = staticCsp(` ${LAB_CONNECT}`);

const common = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ...(https
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The site has two root layouts, (site) and (portal), so a URL that matches neither would get
  // Next's bare 404 with no lang, styles or way home. app/global-not-found.tsx replaces it.
  experimental: { globalNotFound: true },
  // next dev would otherwise write an AGENTS.md into site/ on every start.
  agentRules: false,
  reactStrictMode: true,
  // `next dev` builds into its own folder, so a `next build` cannot empty the directory a running
  // dev server reads from.
  distDir: dev ? ".next-dev" : ".next",
  transpilePackages: ["@asylon/model"],
  turbopack: { root: repoRoot },
  outputFileTracingRoot: repoRoot,
  // lib/repo.ts and lib/research.ts read the repository at paths known only at run time, so their
  // calls are marked untraced and the folders the server may read are listed here instead. The
  // fetched datasets in data/raw/ are inputs to scripts/ and are never shipped.
  outputFileTracingIncludes: {
    "/**": [
      "../data/*.json",
      "../data/*.csv",
      "../data/derived/**",
      "../data/decisions/**",
      "../data/inputs/**",
      "../data/sites/**",
      "../data/threats/**",
      // The score rubrics model_point quotes (lib/point.ts).
      "../data/SCHEMA.md",
      "../research/**",
      "../agreements/**",
    ],
  },
  // The commit a deploy was built from, printed in every page's head (tools/site/deploy.sh checks it).
  env: { ASYLON_BUILD: process.env.ASYLON_BUILD?.trim() || "dev" },
  async headers() {
    return [
      { source: "/:path*", headers: common },
      {
        source: "/((?!members|signin|api|treasury/lab|treasury/watch).*)",
        headers: [{ key: "Content-Security-Policy", value: STATIC_CSP }],
      },
      { source: "/treasury/lab", headers: [{ key: "Content-Security-Policy", value: LAB_CSP }] },
      { source: "/treasury/watch", headers: [{ key: "Content-Security-Policy", value: LAB_CSP }] },
      {
        source: "/(members|signin)(.*)",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      // Sign-in opens orangecheck's sign-in window, which hands its token back to this page; a page
      // sent with `same-origin` would never get it. tools/site/deploy.sh checks it.
      {
        source: "/signin",
        headers: [{ key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" }],
      },
    ];
  },
};

export default nextConfig;
