"use client";

import { useEffect, useRef, useState } from "react";

const hex = (b: ArrayBuffer) =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

/**
 * A document chosen here is fingerprinted in the browser: its SHA-256 goes with the form as `name`,
 * and the file itself goes nowhere (its input has no name, so the form never sends it). A member
 * without JavaScript, or who took the fingerprint themselves, types it into `typed` instead.
 */
export function FileFingerprint({
  name,
  typed,
  label,
}: {
  name: string;
  typed: string;
  label: string;
}) {
  const [hash, setHash] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const clear = () => setHash("");
    form.addEventListener("reset", clear);
    return () => form.removeEventListener("reset", clear);
  }, []);
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return setHash("");
    setBusy(true);
    try {
      setHash(hex(await crypto.subtle.digest("SHA-256", await file.arrayBuffer())));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <label className="field">
        <span>{label}</span>
        <input ref={ref} type="file" onChange={pick} data-fingerprint-file="" />
        <span className="hint mono-break" data-fingerprint={hash}>
          {busy
            ? "Taking its fingerprint…"
            : hash
              ? `Its SHA-256, which is all that is recorded: ${hash}`
              : "Only its SHA-256 is recorded, taken here in your browser. The file stays with you."}
        </span>
      </label>
      <input type="hidden" name={name} value={hash} />
      <label className="field">
        <span>Or its SHA-256, if you took it yourself</span>
        <input
          name={typed}
          spellCheck={false}
          autoComplete="off"
          pattern="[0-9a-fA-F]{64}"
          className="mono-break"
        />
      </label>
    </>
  );
}
