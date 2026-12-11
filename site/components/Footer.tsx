import Link from "next/link";
import { PortalLink } from "@/components/PortalLink";
import { SITE } from "@/lib/site";
import { Mark } from "./Mark";

export function Footer() {
  const build = process.env.ASYLON_BUILD ?? "dev";
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div className="stack">
          <p className="brand footer-brand">
            <Mark size={20} />
            <span>Asylon</span>
          </p>
          <p className="footer-about">
            From the Greek <em>asylon</em>, inviolable: the root of asylum. An open plan for a
            village built to come through what comes next, with its limits stated. Research, data
            and code are public.
          </p>
          <p className="coord">
            build {build} · <a href={SITE.repo}>source</a> · text CC BY 4.0 · code MIT
          </p>
        </div>
        <nav aria-labelledby="footer-plan">
          <h2 id="footer-plan" className="footer-h">
            The plan
          </h2>
          <ul>
            <li>
              <Link href="/summary">The plan on one page</Link>
            </li>
            <li>
              <Link href="/threats">Threats</Link>
            </li>
            <li>
              <Link href="/location">Location</Link>
            </li>
            <li>
              <Link href="/village">Village</Link>
            </li>
            <li>
              <Link href="/roadmap">Roadmap</Link>
            </li>
            <li>
              <Link href="/roadmap/phase-0">Phase 0 checklist</Link>
            </li>
            <li>
              <Link href="/roadmap/skills">Skills the village needs</Link>
            </li>
          </ul>
        </nav>
        <nav aria-labelledby="footer-held">
          <h2 id="footer-held" className="footer-h">
            How it is held
          </h2>
          <ul>
            <li>
              <Link href="/charter">Charter</Link>
            </li>
            <li>
              <Link href="/treasury">Treasury and agreements</Link>
            </li>
            <li>
              <Link href="/ledger">Public ledger</Link>
            </li>
            <li>
              <Link href="/decisions">Every choice, argued again</Link>
            </li>
            <li>
              <Link href="/research">Research and data</Link>
            </li>
          </ul>
        </nav>
        <nav aria-labelledby="footer-part">
          <h2 id="footer-part" className="footer-h">
            Taking part
          </h2>
          <ul>
            <li>
              <Link href="/join">Join</Link>
            </li>
            <li className="if-out">
              <PortalLink href="/signin">Sign in</PortalLink>
            </li>
            <li className="if-in">
              <PortalLink href="/members">Your portal</PortalLink>
            </li>
            <li>
              <Link href="/privacy">Privacy</Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
