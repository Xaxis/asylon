import type { Metadata } from "next";
import { NothingHere } from "@/components/NothingHere";
import { baseMetadata, baseViewport, Shell } from "@/components/Shell";
import "./globals.css";

export const metadata: Metadata = { ...baseMetadata, title: "Not found" };
export const viewport = baseViewport;

/** The 404 for a URL that matches no page, in the site's own frame so it has a way home. */
export default function GlobalNotFound() {
  return (
    <Shell>
      <NothingHere />
    </Shell>
  );
}
