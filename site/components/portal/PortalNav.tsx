"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ADMIN_LINK, MEMBERS_GROUPS, type NavGroup, STEWARDS_NAV } from "@/lib/portal-nav";

const MESSAGES = "/members/messages";

/**
 * The portal's side navigation, in labelled groups on a wide screen. On a phone it is one row that
 * scrolls sideways, and the group labels give way to the links. Messages is left out until the
 * privacy notice that names it is in force (`messages`).
 */
export function PortalNav({
  steward,
  admin,
  messages,
}: {
  steward: boolean;
  admin: boolean;
  messages: boolean;
}) {
  const path = usePathname();
  const row = useRef<HTMLDivElement>(null);
  // On a phone the row scrolls sideways, so a page far along it opened with its own link out of
  // sight. Bring that link to the middle of the row, scrolling the row alone, never the page.
  useEffect(() => {
    const strip = row.current;
    const here = strip?.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!strip || !here || path === null || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollLeft = Math.max(0, here.offsetLeft - (strip.clientWidth - here.offsetWidth) / 2);
  }, [path]);
  const roles = [...(steward ? [STEWARDS_NAV] : []), ...(admin ? [ADMIN_LINK] : [])];
  const groups: NavGroup[] = [
    ...MEMBERS_GROUPS.map((g) =>
      messages ? g : { ...g, items: g.items.filter((i) => i.href !== MESSAGES) },
    ),
    ...(roles.length ? [{ label: "Your roles", items: roles }] : []),
  ];
  return (
    <nav className="portal-nav" aria-label="Members">
      <div className="portal-groups" ref={row}>
        {groups.map((g) => (
          <div key={g.label ?? "top"} className="portal-group">
            {g.label ? <p className="portal-group-label">{g.label}</p> : null}
            <ul>
              {g.items.map((i) => {
                const current =
                  i.href === "/members"
                    ? path === i.href
                    : path === i.href || path.startsWith(`${i.href}/`);
                return (
                  <li key={i.href}>
                    <Link href={i.href} aria-current={current ? "page" : undefined}>
                      {i.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
