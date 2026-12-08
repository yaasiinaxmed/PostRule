import { connection } from "next/server";
import { getAIConfig } from "@/lib/ai-config";
import { resolveDatabaseEnv } from "@/lib/db";
import { json } from "@/lib/http";
import { getCounts } from "@/lib/repo";
import type { StatusReport } from "@/lib/types";

export async function GET() {
  await connection();

  const dbEnv = resolveDatabaseEnv();
  let database: StatusReport["database"];
  if (!dbEnv) {
    database = {
      configured: false,
      connected: false,
      envVar: null,
      message: "DATABASE_URL / NETLIFY_DB_URL is not set. Run `netlify dev` or deploy to Netlify to provision Netlify Database.",
      counts: null,
    };
  } else {
    try {
      const counts = await getCounts();
      database = { configured: true, connected: true, envVar: dbEnv.envVar, message: "Netlify Database connected.", counts };
    } catch (error) {
      const reason = error instanceof Error ? error.message.split("\n")[0].slice(0, 160) : "unknown error";
      console.error(`[postrule] database status check failed: ${reason}`);
      database = {
        configured: true,
        connected: false,
        envVar: dbEnv.envVar,
        message: `Database configured via ${dbEnv.envVar} but the connection failed.`,
        counts: null,
      };
    }
  }

  const ai = getAIConfig();
  const report: StatusReport = {
    database,
    ai: { configured: Boolean(ai.apiKey), mode: ai.mode, model: ai.model, message: ai.message },
    runtime: {
      onNetlify: process.env.NETLIFY === "true" || Boolean(process.env.SITE_ID) || Boolean(process.env.DEPLOY_ID),
      context: process.env.CONTEXT ?? null,
      nodeEnv: process.env.NODE_ENV ?? "development",
    },
  };
  return json(report);
}
