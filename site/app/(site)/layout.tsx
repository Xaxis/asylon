import { baseMetadata, baseViewport, Shell } from "@/components/Shell";
import "../globals.css";

export const metadata = baseMetadata;
export const viewport = baseViewport;

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
