import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { PortalLink } from "@/components/PortalLink";
import { PrintButton } from "@/components/PrintButton";
import { readJson } from "@/lib/repo";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Phase 0 checklist",
  description:
    "What one household can do now, wherever it lives, to be safer on its own and ready for the village. Printable.",
};

interface Phase0 {
  note: string;
  groups: {
    id: string;
    label: string;
    items: { id: string; label: string; why: string; link?: string }[];
  }[];
}

const SELF = "/roadmap/phase-0";

export default function Phase0Page() {
  const p = readJson<Phase0>("data/phase0.json");
  const count = p.groups.reduce((n, g) => n + g.items.length, 0);
  return (
    <>
      <PageHead eyebrow="Roadmap · Phase 0" title="Start where you are" lede={p.note}>
        <p className="head-actions no-print">
          <PrintButton />
          <PortalLink className="btn quiet" href="/members/phase-0">
            Track it in the portal
          </PortalLink>
        </p>
      </PageHead>
      <section className="section">
        <div className="wrap checklist">
          {p.groups.map((g, gi) => (
            <section key={g.id} className="checklist-group" aria-labelledby={`g-${g.id}`}>
              <h2 id={`g-${g.id}`}>
                <span className="checklist-num">{gi + 1}</span> {g.label}
              </h2>
              <ul>
                {g.items.map((it) => (
                  <li key={it.id}>
                    <span className="box" aria-hidden="true" />
                    <span>
                      <strong>{it.label}</strong>
                      <span className="checklist-why">
                        {it.why}
                        {it.link && it.link !== SELF ? (
                          <>
                            {" "}
                            <Link href={it.link} className="no-print">
                              More
                            </Link>
                          </>
                        ) : null}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="muted checklist-foot">
            {count} things, none urgent, all worth doing. {SITE.name} · {SITE.domain}
            {SELF}
          </p>
        </div>
      </section>
    </>
  );
}
