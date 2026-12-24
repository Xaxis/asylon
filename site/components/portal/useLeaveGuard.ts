"use client";

import { type RefObject, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/action";

/** What a member is asked before a link takes them away from changes they have not saved. */
export const LEAVE_UNSAVED =
  "You have changes on this page that are not saved. Leave without saving them?";

/** A form's values as one string, to tell whether anything changed since the member began. */
function snapshot(f: HTMLFormElement): string {
  return JSON.stringify(
    [...new FormData(f).entries()].map(([k, v]) => [k, typeof v === "string" ? v : v.name]),
  );
}

// One listener for the page, however many forms it has, so a member is asked once.
const changedForms = new Set<() => boolean>();
let leaving = false;
let installed = false;

const anyChanged = () => !leaving && [...changedForms].some((changed) => changed());

function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
    return;
  const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
  if (!(a instanceof HTMLAnchorElement) || a.target === "_blank" || a.hasAttribute("download"))
    return;
  const to = new URL(a.href, window.location.href);
  const here = window.location;
  // A link within this page (the contents, "See the stewards' notices") leaves nothing behind.
  if (to.origin === here.origin && to.pathname === here.pathname && to.search === here.search)
    return;
  if (!anyChanged()) return;
  if (window.confirm(LEAVE_UNSAVED)) {
    // Asked once: a link that reloads the page must not ask again as it unloads.
    leaving = true;
    return;
  }
  e.preventDefault();
  e.stopPropagation();
}

function onBeforeUnload(e: BeforeUnloadEvent) {
  if (!anyChanged()) return;
  e.preventDefault();
  // Older browsers ask only when this is set.
  e.returnValue = "";
}

/**
 * Asks before a member leaves a form with changes not yet saved, by a link (the portal's own row,
 * a breadcrumb, Phase 0's "More"), a reload or closing the tab. Tapping away used to drop every
 * tick and line typed since the last save, with no word.
 *
 * What counts as a change is measured from the form's values when the member first touches it, not
 * when it renders, so a value a component sets as it starts is not mistaken for theirs. An accepted
 * save starts over: the form is back to what is stored.
 */
export function useLeaveGuard(ref: RefObject<HTMLFormElement | null>, state: ActionState) {
  const base = useRef<string | null>(null);
  useEffect(() => {
    if (state?.ok) base.current = null;
  }, [state]);
  useEffect(() => {
    const f = ref.current;
    if (!f) return;
    const begin = () => {
      if (base.current === null) base.current = snapshot(f);
    };
    const changed = () => base.current !== null && f.isConnected && snapshot(f) !== base.current;
    for (const kind of ["pointerdown", "keydown", "focusin"] as const)
      f.addEventListener(kind, begin, true);
    changedForms.add(changed);
    // A form that mounts is on a page the member chose to be on.
    leaving = false;
    if (!installed) {
      installed = true;
      document.addEventListener("click", onClick, true);
      window.addEventListener("beforeunload", onBeforeUnload);
    }
    return () => {
      for (const kind of ["pointerdown", "keydown", "focusin"] as const)
        f.removeEventListener(kind, begin, true);
      changedForms.delete(changed);
    };
  }, [ref]);
}
