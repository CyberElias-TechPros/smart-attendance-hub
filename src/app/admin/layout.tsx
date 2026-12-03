import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/AppShell";
import { requireServerRole } from "@/server/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin — SLAMS",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireServerRole("admin");
  return <AdminShell user={user}>{children}</AdminShell>;
}
