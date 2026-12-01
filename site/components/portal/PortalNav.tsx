"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/members", label: "Overview" },
  { href: "/members/profile", label: "Profile" },
  { href: "/members/skills", label: "Skills" },
  { href: "/members/phase-0", label: "Phase 0" },
  { href: "/members/agreements", label: "Agreements" },
  { href: "/members/pledges", label: "Pledges" },
  { href: "/members/keys", label: "Bitcoin keys" },
  { href: "/members/receipts", label: "Receipts" },
  { href: "/members/directory", label: "Directory" },
  { href: "/members/places", label: "Places" },
  { href: "/members/account", label: "Account" },
];

export function PortalNav({ steward, admin }: { steward: boolean; admin: boolean }) {
  const path = usePathname();
  const items = [
    ...ITEMS,
    ...(steward ? [{ href: "/members/stewards", label: "Stewards" }] : []),
    ...(admin ? [{ href: "/members/admin", label: "Admin" }] : []),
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
