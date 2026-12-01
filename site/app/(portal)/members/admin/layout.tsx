import { requireAdmin } from "@/server/auth/viewer";
import { AdminNav } from "./AdminNav";

/**
 * The admin panel's frame. It checks the admin too, so its navigation never reaches anyone else;
 * every page and every action still checks on its own.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <AdminNav />
      {children}
    </>
  );
}
