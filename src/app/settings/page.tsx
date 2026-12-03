import type { Metadata } from "next";
import { RoleShell } from "@/components/AppShell";
import { SettingsClient } from "@/components/pages/SettingsClient";
import { requireServerAuth } from "@/server/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Settings — SLAMS",
  robots: { index: false, follow: false },
};

export default async function SettingsPage() {
  const user = await requireServerAuth();
  return (
    <RoleShell user={user}>
      <SettingsClient user={user} />
    </RoleShell>
  );
}
