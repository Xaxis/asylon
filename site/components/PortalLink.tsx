import Link from "next/link";

/**
 * A link from a public page into the members portal (/members, /signin). It is never prefetched:
 * for a signed-out visitor the prefetch is always a redirect to /signin, which costs a server
 * call on every page view, and on Vercel the redirected prefetch leaves a stream open that keeps
 * the page from ever going idle.
 */
export function PortalLink(props: Omit<React.ComponentProps<typeof Link>, "prefetch">) {
  return <Link {...props} prefetch={false} />;
}
