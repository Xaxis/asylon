"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_LINK, MEMBERS_NAV, STEWARDS_NAV } from "@/lib/portal-nav";

export function PortalNav({ steward, admin }: { steward: boolean; admin: boolean }) {
  const path = usePathname();
  const items = [
    ...MEMBERS_NAV,
    ...(steward ? [STEWARDS_NAV] : []),
    ...(admin ? [ADMIN_LINK] : []),
  ];
  return (
    <nav className="portal-nav" aria-label="Members">
      <ul>
        {items.map((i) => {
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
    </nav>
  );
}
