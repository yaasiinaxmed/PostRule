import { connection } from "next/server";
import { json } from "@/lib/http";
import type { IntegrationSession } from "@/lib/integration-types";
import { cookieToken, oauthAvailable } from "@/lib/oauth";

/** Which sign-ins this deployment offers, and which ones this browser is connected to. */
export async function GET(request: Request) {
  await connection();
  const session: IntegrationSession = {
    github: { available: oauthAvailable("github"), connected: cookieToken(request, "github") !== null },
    netlify: { available: oauthAvailable("netlify"), connected: cookieToken(request, "netlify") !== null },
  };
  return json(session);
}
