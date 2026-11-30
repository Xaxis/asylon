import type { Metadata } from "next";
import { ActionForm } from "@/components/portal/ActionForm";
import { KeyProof } from "@/components/portal/KeyProof";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { proveKey, revokeKey } from "./actions";

export const metadata: Metadata = { title: "Bitcoin keys" };
export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export default async function Keys() {
  const viewer = await requireViewer();
  const keys = await pg()<
    {
      address: string;
      network: string;
      label: string;
      verified_at: Date;
      revoked_at: Date | null;
    }[]
  >`
    select address, network, label, verified_at, revoked_at from asylon.keys
     where member_id = ${viewer.memberId} order by revoked_at nulls first, verified_at desc`;
  return (
    <>
      <header>
        <p className="label">Bitcoin keys</p>
        <h1>Keys you control</h1>
        <p className="lede">
          A proven key lets you sign agreements with a signature anyone can check, without trusting
          Asylon or your email. Later, the same keys can hold a share of a village escrow or
          treasury. Proving a key moves no money and reveals no balance.
        </p>
      </header>
      {keys.length ? (
        <section className="panel stack" aria-labelledby="yours">
          <h2 id="yours">Your keys</h2>
          {keys.map((k) => (
            <div key={k.address} className="key-row">
              <div>
                <code className="mono-break">{k.address}</code>
                <p className="muted" style={{ margin: "0.25rem 0 0", fontSize: "0.85rem" }}>
                  {k.label ? `${k.label} · ` : ""}
                  {k.network} · proven {fmt.format(k.verified_at)}
                  {k.revoked_at ? ` · revoked ${fmt.format(k.revoked_at)}` : ""}
                </p>
              </div>
              {!k.revoked_at ? (
                <details>
                  <summary className="linkish">Revoke</summary>
                  <ActionForm
                    action={revokeKey}
                    submit="Revoke this key"
                    busy="Revoking…"
                    quiet
                    className="stack revoke"
                  >
                    <input type="hidden" name="address" value={k.address} />
                    <label className="field">
                      <span>Why (optional, kept with the record)</span>
                      <input name="reason" maxLength={200} placeholder="Lost the device" />
                    </label>
                  </ActionForm>
                </details>
              ) : (
                <span className="tag">Revoked</span>
              )}
            </div>
          ))}
        </section>
      ) : null}
      <KeyProof
        action={proveKey}
        memberId={viewer.memberId}
        day={new Date().toISOString().slice(0, 10)}
      />
    </>
  );
}
