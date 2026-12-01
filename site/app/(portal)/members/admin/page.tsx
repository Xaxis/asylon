import type { Metadata } from "next";
import { requireAdmin } from "@/server/auth/viewer";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function Admin() {
  await requireAdmin();
  return (
    <header>
      <p className="label">Admin</p>
      <h1>Administration</h1>
      <p className="lede">For the founder alone.</p>
    </header>
  );
}
