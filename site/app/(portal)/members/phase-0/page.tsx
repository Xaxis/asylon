import { fillTarget } from "@asylon/model";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/portal/ActionForm";
import { PathNext } from "@/components/portal/Path";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { phase0, phase0Href } from "@/server/phase0";
import { saveChecklist } from "./actions";

export const metadata: Metadata = { title: "Phase 0" };
export const dynamic = "force-dynamic";

export default async function Phase0() {
  const viewer = await requireViewer();
  const done = new Set(
    (
      await pg()<
        { item_id: string }[]
      >`select item_id from asylon.checklist where member_id = ${viewer.memberId}`
    ).map((r) => r.item_id),
  );
  const { note, groups, target } = phase0();
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  return (
    <>
      <header>
        <p className="label">Phase 0</p>
        <h1>Your own Phase 0</h1>
        <p className="lede">{fillTarget(note, target)}</p>
      </header>
      <div className="meter" role="img" aria-label={`${done.size} of ${total} done`}>
        <span style={{ width: `${(done.size / total) * 100}%` }} />
      </div>
      <ActionForm action={saveChecklist} submit="Save progress" sticky>
        {groups.map((g) => (
          <fieldset key={g.id} className="panel skill-group">
            <legend>{fillTarget(g.label, target)}</legend>
            {g.items.map((i) => {
              const href = phase0Href(i);
              return (
                <label key={i.id} className="check checklist-item">
                  <input type="checkbox" name="done" value={i.id} defaultChecked={done.has(i.id)} />
                  <span>
                    <span className="skill-name">{fillTarget(i.label, target)}</span>
                    <span className="muted skill-why" style={{ display: "block" }}>
                      {fillTarget(i.why, target).replace(/\s*\[@[^\]]+\]/g, "")}
                      {href ? (
                        <>
                          {" "}
                          {/* A new tab, so the ticks not yet saved stay where they are. */}
                          <a
                            href={href}
                            className="more"
                            target="_blank"
                            rel="noopener"
                            aria-label={`More on ${fillTarget(i.label, target)} (opens in a new tab)`}
                          >
                            More
                          </a>
                        </>
                      ) : null}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
        ))}
      </ActionForm>
      <p className="muted" style={{ fontSize: "0.9rem" }}>
        The printable version, sized and priced for your household, with sources, is at{" "}
        <Link href="/roadmap/phase-0">Roadmap, Phase 0</Link>.
      </p>
      <PathNext here="/members/phase-0" />
    </>
  );
}
