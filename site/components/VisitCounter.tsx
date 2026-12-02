import Script from "next/script";

/**
 * Overlook's visit counter (overlook.technology, the founder's own analytics), on the public pages
 * only: app/(site)/layout.tsx renders it and the portal's layout never does. It sets no cookies and
 * stores nothing on the device unless the visitor opts out, as the privacy notice says. The site
 * key comes from OVERLOOK_SITE, so a server without it renders no tag; next.config.ts lets the
 * script load from Overlook and report there, on public pages alone.
 *
 * next/script adds the tag after hydration and renders nothing where it stands.
 */
const SITE_KEY = /^ws_[a-z0-9]{10}$/;
// A second guard: the portal, sign-in and the API, whose paths carry document and receipt ids, are
// never counted even if a page there ever loaded the script.
const EXCLUDE = "/members,/members/**,/signin,/signin/**,/api/**";

export function VisitCounter() {
  const site = process.env.OVERLOOK_SITE?.trim();
  if (!site || !SITE_KEY.test(site)) return null;
  return (
    <Script
      src="https://overlook.technology/s.js"
      data-site={site}
      data-exclude={EXCLUDE}
      strategy="afterInteractive"
    />
  );
}
