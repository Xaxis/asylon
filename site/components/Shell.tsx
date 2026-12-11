import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Inter, Newsreader } from "next/font/google";
import { SIGNED_IN_SCRIPT } from "@/lib/signed-in";
import { SITE } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";
import { Footer } from "./Footer";
import { Header } from "./Header";

const serif = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  variable: "--font-serif",
  display: "swap",
});
const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const baseMetadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name}: ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  // No og:url here: a layout-level url would make every page claim to be the home page.
  openGraph: { siteName: SITE.name, type: "website" },
  other: { "asylon-build": process.env.ASYLON_BUILD ?? "dev" },
};

const HEAD_SCRIPT = THEME_SCRIPT + SIGNED_IN_SCRIPT;

export const baseViewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f0e8" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1211" },
  ],
};

/**
 * The document both halves of the site share. The public half is prerendered and passes no nonce;
 * the portal passes the per-request nonce from proxy.ts so its one inline script may run.
 */
export function Shell({ children, nonce }: { children: React.ReactNode; nonce?: string }) {
  return (
    <html
      lang="en"
      className={`${serif.variable} ${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      {/* biome-ignore lint/style/noHeadElement: the App Router's root layout owns <head>; the rule is for the pages router */}
      <head>
        {/* Before the first paint: the reader's theme, and whether this browser is signed in. */}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: fixed strings, no input */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }} />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
