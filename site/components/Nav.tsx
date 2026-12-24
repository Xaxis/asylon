"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { NAV } from "@/lib/site";
import { PortalLink } from "./PortalLink";

/**
 * Whether a link is the page being read ("page"), the section it belongs to ("true", so
 * /threats/x marks Threats), or neither.
 */
function current(path: string, href: string): "page" | "true" | undefined {
  if (path === href) return "page";
  return path.startsWith(`${href}/`) ? "true" : undefined;
}

/** The header's links on a wide screen, with the current section marked. */
export function NavLinks() {
  const path = usePathname() ?? "";
  return (
    <nav className="nav" aria-label="Main">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={current(path, n.href)}>
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * The header's way in. A visitor gets Join and Sign in (Sign in in the menu on the narrowest
 * phones); a signed-in member gets their portal instead (lib/signed-in.ts says how the page knows
 * before it is drawn).
 */
export function AccountLinks() {
  const path = usePathname() ?? "";
  return (
    <>
      <Link
        href="/join"
        className="btn small header-join if-out"
        aria-current={current(path, "/join")}
      >
        Join
      </Link>
      <PortalLink href="/signin" className="btn small quiet header-signin if-out">
        Sign in
      </PortalLink>
      <PortalLink
        href="/members"
        className="btn small if-in"
        aria-current={current(path, "/members")}
      >
        Your portal
      </PortalLink>
    </>
  );
}

/** The phone menu's way in, after the sections: the same choice the header makes. */
const MENU_WAY_IN = [
  { href: "/join", label: "Join", when: "if-out", portal: false },
  { href: "/signin", label: "Sign in", when: "if-out", portal: true },
  { href: "/members", label: "Your portal", when: "if-in", portal: true },
] as const;

/**
 * The phone menu. It closes when the page changes (a link, or back and forward), when a link to
 * the page already open is chosen, and on Escape, so it never sits over the page it opened.
 */
export function Menu() {
  const path = usePathname() ?? "";
  const ref = useRef<HTMLDetailsElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the path is the trigger, not an input
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [path]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const d = ref.current;
      if (e.key !== "Escape" || !d?.open) return;
      d.open = false;
      d.querySelector("summary")?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const close = () => {
    if (ref.current) ref.current.open = false;
  };

  return (
    <details className="menu-toggle" ref={ref}>
      <summary className="icon-btn" aria-label="Menu">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </summary>
      <nav className="menu-panel" aria-label="Main">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={current(path, n.href)} onClick={close}>
            {n.label}
          </Link>
        ))}
        {MENU_WAY_IN.map((n) => {
          const Way = n.portal ? PortalLink : Link;
          return (
            <Way
              key={n.href}
              href={n.href}
              className={n.when}
              aria-current={current(path, n.href)}
              onClick={close}
            >
              {n.label}
            </Way>
          );
        })}
      </nav>
    </details>
  );
}
