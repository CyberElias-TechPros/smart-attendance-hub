import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginClient } from "@/components/pages/LoginClient";
import { getServerRepo } from "@/server/database";
import { getCurrentUser, roleHome } from "@/server/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in — SLAMS",
  description: "Sign in to your SLAMS attendance workspace.",
};

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(roleHome(user.role));
  }
  const repo = await getServerRepo();
  const initialSettings = await repo.publicSettings();
  return <LoginClient initialSettings={initialSettings} />;
}
