import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LecturerShell } from "@/components/AppShell";
import { requireServerRole } from "@/server/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lecturer — SLAMS",
  robots: { index: false, follow: false },
};

export default async function LecturerLayout({ children }: { children: ReactNode }) {
  const user = await requireServerRole("lecturer");
  return <LecturerShell user={user}>{children}</LecturerShell>;
}
