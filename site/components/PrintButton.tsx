"use client";

/** Prints the page; hidden in print, and absent without JavaScript (the browser's own print works). */
export function PrintButton({ label = "Print this list" }: { label?: string }) {
  return (
    <button type="button" className="btn quiet no-print" onClick={() => window.print()}>
      {label}
    </button>
  );
}
