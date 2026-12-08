import { connection } from "next/server";
import { getAIConfig } from "@/lib/ai-config";
import { resolveDatabaseEnv } from "@/lib/db";
import { json } from "@/lib/http";
import { getCounts, storageBackend } from "@/lib/repo";
import type { StatusReport } from "@/lib/types";

const LABEL = { postgres: "Netlify Database", blobs: "Netlify Blobs" } as const;

export async function GET() {
  await connection();

  const backend = storageBackend();
  const envVar = backend === "postgres" ? (resolveDatabaseEnv()?.envVar ?? null) : null;
  let database: StatusReport["database"];
  if (!backend) {
    database = {
      backend: null,
      configured: false,
      connected: false,
      envVar: null,
      message: "No storage configured. Deploy to Netlify (Netlify Blobs), run `netlify dev`, or set DATABASE_URL.",
      counts: null,
    };
  } else {
    try {
      const counts = await getCounts();
      database = { backend, configured: true, connected: true, envVar, message: `${LABEL[backend]} connected.`, counts };
    } catch (error) {
      const reason = error instanceof Error ? error.message.split("\n")[0].slice(0, 160) : "unknown error";
      console.error(`[postrule] storage status check failed: ${reason}`);
      database = {
        backend,
        configured: true,
        connected: false,
        envVar,
        message: `${LABEL[backend]} is configured but the connection failed.`,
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
