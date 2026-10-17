// Reports which credentials .env.local provides (booleans only, never the values).
import { DEFAULT_FOUNDRY_MODEL, type ServerConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export function GET() {
  const config: ServerConfig = {
    xaiApiKey: !!process.env.XAI_API_KEY,
    foundryEndpoint: !!process.env.FOUNDRY_ENDPOINT,
    foundryApiKey: !!process.env.FOUNDRY_API_KEY,
    foundryModel: process.env.FOUNDRY_MODEL || DEFAULT_FOUNDRY_MODEL,
    openaiBaseUrl: !!process.env.OPENAI_BASE_URL,
    openaiApiKey: !!process.env.OPENAI_API_KEY,
    openaiModel: process.env.OPENAI_MODEL || "",
  };
  return Response.json(config);
}
