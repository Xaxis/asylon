"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./admin.module.css";

const ITEMS = [
  { href: "/members/admin", label: "Overview" },
  { href: "/members/admin/applications", label: "Applications" },
  { href: "/members/admin/documents", label: "Documents" },
  { href: "/members/admin/stewards", label: "Stewards" },
  { href: "/members/admin/members", label: "Members" },
  { href: "/members/admin/settings", label: "Settings" },
  { href: "/members/admin/candidates", label: "Candidates" },
  { href: "/members/admin/tokens", label: "Tokens" },
  { href: "/members/admin/audit", label: "Audit" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className={styles.subnav} aria-label="Admin">
      <ul>
        {ITEMS.map((i) => {
          const current =
            i.href === "/members/admin"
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
