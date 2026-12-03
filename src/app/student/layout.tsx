import type { Metadata } from "next";
import type { ReactNode } from "react";
import { StudentShell } from "@/components/AppShell";
import { requireServerRole } from "@/server/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Student — SLAMS",
  robots: { index: false, follow: false },
};

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const user = await requireServerRole("student");
  return <StudentShell user={user}>{children}</StudentShell>;
}
