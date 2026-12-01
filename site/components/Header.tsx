import Link from "next/link";
import { PortalLink } from "@/components/PortalLink";
import { Mark } from "./Mark";
import { JoinLink, Menu, NavLinks } from "./Nav";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  return (
    <header className="site-header">
      <div className="wrap bar">
        <Link href="/" className="brand" aria-label="Asylon, home">
          <Mark size={24} />
          <span>Asylon</span>
        </Link>
        <NavLinks />
        <div className="header-tools">
          <JoinLink />
          <PortalLink href="/members" className="btn small quiet">
            Members
          </PortalLink>
          <ThemeToggle />
          <Menu />
        </div>
      </div>
    </header>
  );
}
