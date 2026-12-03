import type { Metadata } from "next";
import { baseMetadata, baseViewport, Shell } from "@/components/Shell";
import { VisitCounter } from "@/components/VisitCounter";
import "../globals.css";

// orangecheck verifies asylon.space by finding the project's domain token in the home page's head.
// The token is public by design; OC_DOMAIN_VERIFY_TOKEN holds it, and a value of any other shape is
// left out rather than written into the page.
const TOKEN = /^[A-Za-z0-9._~-]{16,200}$/;
const verify = process.env.OC_DOMAIN_VERIFY_TOKEN?.trim();

export const metadata: Metadata =
  verify && TOKEN.test(verify)
    ? { ...baseMetadata, other: { ...baseMetadata.other, "oc-domain-verify": verify } }
    : baseMetadata;
export const viewport = baseViewport;

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <Shell>
      {children}
      <VisitCounter />
    </Shell>
  );
}
