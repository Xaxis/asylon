import { headers } from "next/headers";
import { baseMetadata, baseViewport, Shell } from "@/components/Shell";
import "../globals.css";

export const metadata = { ...baseMetadata, robots: { index: false, follow: false } };
export const viewport = baseViewport;

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return <Shell nonce={nonce}>{children}</Shell>;
}
