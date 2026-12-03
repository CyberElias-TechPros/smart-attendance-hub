import { getServerEnv } from "@/server/database";
import { handleApiRequest } from "@/server/handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function dispatch(request: Request): Promise<Response> {
  const env = await getServerEnv();
  return handleApiRequest(request, env);
}

export const GET = dispatch;
export const POST = dispatch;
export const PATCH = dispatch;
export const DELETE = dispatch;
export const OPTIONS = dispatch;
