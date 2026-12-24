import type { Metadata } from "next";
import { ActionForm } from "@/components/portal/ActionForm";
import { KeyProof } from "@/components/portal/KeyProof";
import { PathNext } from "@/components/portal/Path";
import { ATTEST_TTL_MINUTES, attestationId, isAttestation } from "@/lib/attest";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { type DraftState, prepareKey, proveKey, revokeKey } from "./actions";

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
      challenge: string;
      verified_at: Date;
      revoked_at: Date | null;
    }[]
  >`
    select address, network, label, challenge, verified_at, revoked_at from asylon.keys
     where member_id = ${viewer.memberId} order by revoked_at nulls first, verified_at desc`;
  // The newest message still signable, so a member whose phone reloaded the page while they were in
  // their wallet comes back to the same message, not an empty step 2.
  const [pending] = await pg()<
    { id: string; address: string; message: string; expires_at: Date }[]
  >`
    select id, address, message, expires_at from asylon.key_attestations
     where member_id = ${viewer.memberId} and expires_at > now()
     order by expires_at desc limit 1`;
  const active = keys.filter((k) => !k.revoked_at).length;
  const resume: DraftState = pending
    ? {
        ok: true,
        id: pending.id,
        address: pending.address,
        text: pending.message,
        at: pending.expires_at.getTime() - ATTEST_TTL_MINUTES * 60_000,
      }
    : null;
  return (
    <>
      <header>
        <p className="label">Bitcoin keys</p>
        <h1>Keys you control</h1>
        <p className="lede">
          A proven key lets you sign agreements with a signature anyone can check, without trusting
          Asylon or your email. Proving one is a candidate&apos;s step toward founding membership:
          later, the same key is yours in a village escrow or treasury, where it signs; it never
          needs to hold coins itself. Proving a key moves no money and reveals no balance.
        </p>
      </header>
      {keys.length ? (
        <section className="panel stack" aria-labelledby="yours">
          <h2 id="yours">Your keys</h2>
          {keys.some((k) => !k.revoked_at && isAttestation(k.challenge)) ? (
            <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
              A key proven here comes with its{" "}
              <a href="https://github.com/orangecheck/oc-attest-protocol">OC Attest</a> attestation:
              a small file that shows anyone you control the address, checked offline with the open
              orangecheck SDK. It names this site and a random reference, not you, and Asylon never
              publishes it. Keep it, or show it where you choose.
            </p>
          ) : null}
          {keys.map((k) => (
            <div key={k.address} className="key-row">
              <div>
                <code className="mono-break">{k.address}</code>
                <p className="muted" style={{ margin: "0.25rem 0 0", fontSize: "0.85rem" }}>
                  {k.label ? `${k.label} · ` : ""}
                  {k.network} · proven {fmt.format(k.verified_at)}
                  {k.revoked_at ? ` · revoked ${fmt.format(k.revoked_at)}` : ""}
                </p>
                {!k.revoked_at && isAttestation(k.challenge) ? (
                  <p style={{ margin: "0.25rem 0 0", fontSize: "0.85rem" }}>
                    <a href={`/members/keys/${attestationId(k.challenge)}.json`} download>
                      Download its attestation
                    </a>
                  </p>
                ) : null}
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
                    {active === 1 ? (
                      <p className="note" style={{ margin: 0 }} data-last-key="">
                        This is your only proven key. Revoking it undoes the key step on your path
                        until you prove another.
                      </p>
                    ) : null}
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
        prepare={prepareKey}
        prove={proveKey}
        minutes={ATTEST_TTL_MINUTES}
        resume={resume}
      />
      <PathNext here="/members/keys" />
    </>
  );
}
