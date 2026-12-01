import type { Metadata } from "next";
import { NothingHere } from "@/components/NothingHere";

export const metadata: Metadata = { title: { absolute: "Not found" } };

/**
 * A portal page that answers "not found": an unknown agreement, or the admin panel to anyone but
 * the admin. It reads exactly like the 404 for an address that matches no page, so the admin
 * panel's answer says no more than any other missing page.
 */
export default function PortalNotFound() {
  return <NothingHere />;
}
