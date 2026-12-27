import { getAiConfig } from "@/lib/ai-config";

// Read the environment on each request instead of once at build time.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ status: "ok", aiEnabled: getAiConfig() !== null });
}
