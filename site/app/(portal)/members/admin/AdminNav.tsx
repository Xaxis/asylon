"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_NAV } from "@/lib/portal-nav";
import styles from "./admin.module.css";

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className={styles.subnav} aria-label="Admin">
      <ul>
        {ADMIN_NAV.map((i) => {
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
