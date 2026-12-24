/**
 * The portal's pages by path and name: the side navigation every member has (Stewards and Admin
 * only for those who hold them) and the admin panel's own. The navigations draw them and the
 * breadcrumbs (lib/crumbs.ts) name pages by them, so a page is called the same in both. No client
 * or server imports, so either side may read it.
 */
export interface NavItem {
  href: string;
  label: string;
}

export interface NavGroup {
  /** Shown above the group's links on a wide screen; null for the overview, which stands alone. */
  label: string | null;
  items: readonly NavItem[];
}

/**
 * The side navigation in groups, so a member finds a page by what it is for: their own record,
 * what they have signed and hold, and what the circle does together.
 */
export const MEMBERS_GROUPS: readonly NavGroup[] = [
  { label: null, items: [{ href: "/members", label: "Overview" }] },
  {
    label: "You",
    items: [
      { href: "/members/profile", label: "Profile" },
      { href: "/members/skills", label: "Skills" },
      { href: "/members/phase-0", label: "Phase 0" },
      { href: "/members/messages", label: "Messages" },
      { href: "/members/account", label: "Account" },
    ],
  },
  {
    label: "Commitments",
    items: [
      { href: "/members/agreements", label: "Agreements" },
      { href: "/members/pledges", label: "Pledges" },
      { href: "/members/keys", label: "Bitcoin keys" },
      { href: "/members/reminders", label: "Reminders" },
      { href: "/members/receipts", label: "Receipts" },
    ],
  },
  {
    label: "The circle",
    items: [
      { href: "/members/directory", label: "Directory" },
      { href: "/members/decisions", label: "Decisions" },
      { href: "/members/vote", label: "Location vote" },
      { href: "/members/places", label: "Places" },
      { href: "/members/parcels", label: "Parcels" },
      { href: "/members/exchange", label: "Exchange" },
    ],
  },
];
export const MEMBERS_NAV: readonly NavItem[] = MEMBERS_GROUPS.flatMap((g) => g.items);
export const STEWARDS_NAV: NavItem = { href: "/members/stewards", label: "Stewards" };
export const ADMIN_LINK: NavItem = { href: "/members/admin", label: "Admin" };

export const ADMIN_NAV: readonly NavItem[] = [
  { href: "/members/admin", label: "Overview" },
  { href: "/members/admin/applications", label: "Applications" },
  { href: "/members/admin/documents", label: "Documents" },
  { href: "/members/admin/stewards", label: "Appoint stewards" },
  { href: "/members/admin/members", label: "Members" },
  { href: "/members/admin/settings", label: "Settings" },
  { href: "/members/admin/candidates", label: "Proposed places" },
  { href: "/members/admin/votes", label: "Votes" },
  { href: "/members/admin/tokens", label: "Tokens" },
  { href: "/members/admin/audit", label: "Audit" },
];
