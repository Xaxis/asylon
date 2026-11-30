import Link from "next/link";
import { PortalLink } from "@/components/PortalLink";
import { NAV } from "@/lib/site";
import { Mark } from "./Mark";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  return (
    <header className="site-header">
      <div className="wrap bar">
        <Link href="/" className="brand" aria-label="Asylon, home">
          <Mark size={24} />
          <span>Asylon</span>
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="header-tools">
          <PortalLink href="/members" className="btn small quiet">
            Members
          </PortalLink>
          <ThemeToggle />
          <details className="menu-toggle">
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
                <Link key={n.href} href={n.href}>
                  {n.label}
                </Link>
              ))}
              <Link href="/join">Join</Link>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
