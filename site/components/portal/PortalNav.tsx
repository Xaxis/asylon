"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_LINK, MEMBERS_GROUPS, type NavGroup, STEWARDS_NAV } from "@/lib/portal-nav";

/**
 * The portal's side navigation, in labelled groups on a wide screen. On a phone it is one row that
 * scrolls sideways, and the group labels give way to the links.
 */
export function PortalNav({ steward, admin }: { steward: boolean; admin: boolean }) {
  const path = usePathname();
  const roles = [...(steward ? [STEWARDS_NAV] : []), ...(admin ? [ADMIN_LINK] : [])];
  const groups: NavGroup[] = [
    ...MEMBERS_GROUPS,
    ...(roles.length ? [{ label: "Your roles", items: roles }] : []),
  ];
  return (
    <nav className="portal-nav" aria-label="Members">
      <div className="portal-groups">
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
