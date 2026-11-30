import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/portal/ActionForm";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { phase0 } from "@/server/phase0";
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
  const { note, groups } = phase0();
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  return (
    <>
      <header>
        <p className="label">Phase 0</p>
        <h1>Your own Phase 0</h1>
        <p className="lede">{note.split(". Quantities")[0]}.</p>
      </header>
      <div className="meter" role="img" aria-label={`${done.size} of ${total} done`}>
        <span style={{ width: `${(done.size / total) * 100}%` }} />
      </div>
      <ActionForm action={saveChecklist} submit="Save progress">
        {groups.map((g) => (
          <fieldset key={g.id} className="panel skill-group">
            <legend>{g.label}</legend>
            {g.items.map((i) => (
              <label key={i.id} className="check checklist-item">
                <input type="checkbox" name="done" value={i.id} defaultChecked={done.has(i.id)} />
                <span>
                  <span className="skill-name">{i.label}</span>
                  <span className="muted skill-why" style={{ display: "block" }}>
                    {i.why}{" "}
                    <Link href={i.link} className="more">
                      More
                    </Link>
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        ))}
      </ActionForm>
      <p className="muted" style={{ fontSize: "0.9rem" }}>
        The printable version, with quantities and sources, is at{" "}
        <Link href="/roadmap/phase-0">Roadmap, Phase 0</Link>.
      </p>
    </>
  );
}
