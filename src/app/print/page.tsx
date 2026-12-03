import type { Metadata } from "next";
import { Suspense } from "react";
import { PrintClient } from "@/components/pages/PrintClient";
import { requireServerRole } from "@/server/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Print Preview — SLAMS",
  robots: { index: false, follow: false },
};

export default async function PrintPage() {
  const user = await requireServerRole("admin");
  return (
    <Suspense
      fallback={<p className="p-10 text-sm text-muted-foreground">Preparing the report…</p>}
    >
      <PrintClient user={user} />
    </Suspense>
  );
}
