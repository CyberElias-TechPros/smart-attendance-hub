import { LandingClient } from "@/components/pages/LandingClient";
import { getServerRepo } from "@/server/database";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const repo = await getServerRepo();
  const initialSettings = await repo.publicSettings();
  return <LandingClient initialSettings={initialSettings} />;
}
