import { baseMetadata, baseViewport, Shell } from "@/components/Shell";
import { VisitCounter } from "@/components/VisitCounter";
import "../globals.css";

export const metadata = baseMetadata;
export const viewport = baseViewport;

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <Shell>
      {children}
      <VisitCounter />
    </Shell>
  );
}
