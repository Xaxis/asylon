"use client";

import { createContext, useContext, useEffect, useState } from "react";

/** Every figure on the page, already worded, for each household size the reader can pick. */
export type HouseholdTable = Record<number, Record<string, string>>;

const Ctx = createContext<{
  people: number;
  setPeople: (n: number) => void;
  table: HouseholdTable;
} | null>(null);

/**
 * Holds the household size the reader picked. The server renders the page at `initial`, so it
 * reads and prints whole without JavaScript; with it, the picker changes every figure in place.
 */
export function Household({
  table,
  initial,
  children,
}: {
  table: HouseholdTable;
  initial: number;
  children: React.ReactNode;
}) {
  const [people, setPeople] = useState(initial);
  return <Ctx.Provider value={{ people, setPeople, table }}>{children}</Ctx.Provider>;
}

/** One figure for the picked household size. */
export function Per({ k }: { k: string }) {
  const c = useContext(Ctx);
  if (!c) return null;
  return <>{c.table[c.people]?.[k] ?? ""}</>;
}

/** The size picker. Hidden until the page is interactive: without JavaScript it could not work. */
export function HouseholdPicker({ sizes }: { sizes: number[] }) {
  const c = useContext(Ctx);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!c) return null;
  return (
    <fieldset className="p0-picker no-print" hidden={!ready}>
      <legend className="control-label">People in your household</legend>
      <div className="segmented">
        {sizes.map((n) => (
          <label key={n}>
            <input
              type="radio"
              name="p0-people"
              value={n}
              checked={c.people === n}
              onChange={() => c.setPeople(n)}
              aria-label={n === 1 ? "1 person" : `${n} people`}
            />
            <span>{n}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
