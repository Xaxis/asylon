"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Which lock a wallet has: one of the inheritance template's, or another whose length the member
 * types. The length box shows only once "another" is chosen, so a length is never typed beside a
 * lock that would ignore it. Without JavaScript it shows always, and the server refuses a length
 * typed beside one of the template's locks.
 */
export function LockField({
  offered,
  min,
  max,
}: {
  offered: { blocks: number; label: string }[];
  min: number;
  max: number;
}) {
  const first = String(offered[0]?.blocks ?? "other");
  const [lock, setLock] = useState(first);
  const [hydrated, setHydrated] = useState(false);
  const select = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    setHydrated(true);
    // A saved form is reset to its defaults, which puts the select back without telling React.
    const form = select.current?.form;
    const reset = () => setLock(first);
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [first]);
  return (
    <>
      <label className="field">
        <span>The lock</span>
        <select
          ref={select}
          name="lock"
          required
          defaultValue={first}
          onChange={(e) => setLock(e.target.value)}
        >
          {offered.map((p) => (
            <option key={p.blocks} value={p.blocks}>
              {p.label}
            </option>
          ))}
          <option value="other">Another relative lock: type its length</option>
        </select>
        <span className="hint">
          If the wallet has more than one lock, choose the shortest: the first to open is the one a
          refresh must beat.
        </span>
      </label>
      {!hydrated || lock === "other" ? (
        <label className="field">
          <span>Another lock, in blocks</span>
          <input
            name="blocks"
            inputMode="numeric"
            placeholder="4320"
            autoComplete="off"
            pattern="[0-9, ]*"
            required={hydrated}
          />
          <span className="hint">
            Only for another relative lock: the number in its <code>older()</code>, from{" "}
            {min.toLocaleString("en-US")} to {max.toLocaleString("en-US")}.
          </span>
        </label>
      ) : null}
    </>
  );
}
