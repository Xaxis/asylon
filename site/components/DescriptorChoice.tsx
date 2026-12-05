"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { type Built, CHAINS } from "@/lib/lab/chains";

/** Which descriptor a page reads: a contract built in the lab in this browser, or a pasted one. */
export type Choice = { source: "lab" | "paste"; labKey: string; text: string };

/** The lab's first contract if there is one, else an empty paste. */
export const firstChoice = (built: Record<string, Built>): Choice => {
  const first = Object.keys(built)[0];
  return first
    ? { source: "lab", labKey: first, text: "" }
    : { source: "paste", labKey: "", text: "" };
};

/**
 * Choosing a descriptor: one of the contracts built in the lab in this browser, or one pasted with
 * public keys only. `children` follows the pasted descriptor, for what only a pasted one needs.
 */
export function DescriptorChoice({
  built,
  names,
  choice,
  onChange,
  several = false,
  children,
}: {
  built: Record<string, Built>;
  /** Lab contract names by id. */
  names: Record<string, string>;
  choice: Choice;
  onChange: (c: Choice) => void;
  /** Whether several descriptors may be pasted, one per line, for a spend across contracts. */
  several?: boolean;
  children?: ReactNode;
}) {
  const labList = Object.entries(built);
  const set = (part: Partial<Choice>) => onChange({ ...choice, ...part });
  return (
    <>
      <fieldset className="watch-source">
        <legend className="control-label">Descriptor</legend>
        <label>
          <input
            type="radio"
            name="source"
            checked={choice.source === "lab"}
            disabled={!labList.length}
            onChange={() => set({ source: "lab" })}
          />{" "}
          A contract you built in the lab
        </label>
        <label>
          <input
            type="radio"
            name="source"
            checked={choice.source === "paste"}
            onChange={() => set({ source: "paste" })}
          />{" "}
          One you paste
        </label>
      </fieldset>
      {choice.source === "lab" ? (
        labList.length ? (
          <label className="field">
            <span>Contract</span>
            <select value={choice.labKey} onChange={(e) => set({ labKey: e.target.value })}>
              {labList.map(([k, b]) => (
                <option key={k} value={k}>
                  {names[b.id] ?? b.id}, on {CHAINS[b.chain].label}
                </option>
              ))}
            </select>
          </label>
        ) : null
      ) : (
        <>
          <label className="field">
            <span>
              {several
                ? "Descriptors, with public keys only, one per line"
                : "Descriptor, with public keys only"}
            </span>
            <textarea
              name="descriptor"
              rows={several ? 4 : 3}
              spellCheck={false}
              autoComplete="off"
              className="watch-descriptor"
              value={choice.text}
              onChange={(e) => set({ text: e.target.value })}
              placeholder="wsh(or_d(pk(tpub.../<0;1>/*),and_v(v:pkh(tpub.../<0;1>/*),older(144))))"
            />
          </label>
          {children}
        </>
      )}
      {!labList.length ? (
        <p className="muted">
          No contract built in this browser yet.{" "}
          <Link href="/treasury/lab">Build one in the lab</Link> and it appears here.
        </p>
      ) : null}
    </>
  );
}
