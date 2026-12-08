import { NextResponse, type NextRequest } from "next/server";
import {
  exchangeCode,
  isProvider,
  safeNextPath,
  sealToken,
  secureCookies,
  STATE_COOKIE,
  statesMatch,
  TOKEN_COOKIE,
  TOKEN_MAX_AGE,
} from "@/lib/oauth";

function parseStateCookie(value: string | undefined): { provider: string; state: string; next: string } | null {
  if (!value) return null;
  const first = value.indexOf(":");
  const second = value.indexOf(":", first + 1);
  if (first === -1 || second === -1) return null;
  return { provider: value.slice(0, first), state: value.slice(first + 1, second), next: safeNextPath(value.slice(second + 1)) };
}

/** Provider redirects back here with ?code&state. Swaps the code for a token and stores it sealed. */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/auth/[provider]/callback">) {
  const { provider } = await params;
  const saved = parseStateCookie(request.cookies.get(STATE_COOKIE)?.value);
  const back = new URL(saved?.next ?? "/", request.url);

  const finish = (outcome: { connected: string } | { auth_error: string }, token?: { name: string; value: string }) => {
    for (const [k, v] of Object.entries(outcome)) back.searchParams.set(k, v);
    const response = NextResponse.redirect(back);
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set(STATE_COOKIE, "", { path: "/api/auth", maxAge: 0 });
    if (token) {
      response.cookies.set(token.name, token.value, {
        httpOnly: true,
        secure: secureCookies(request),
        sameSite: "lax",
        path: "/",
        maxAge: TOKEN_MAX_AGE,
      });
    }
    return response;
  };

  if (!isProvider(provider)) return finish({ auth_error: "unknown_provider" });
  const query = request.nextUrl.searchParams;
  if (query.get("error")) return finish({ auth_error: `${provider}_denied` });

  const code = query.get("code");
  const state = query.get("state");
  if (!saved || saved.provider !== provider || !code || !state || !statesMatch(saved.state, state)) {
    return finish({ auth_error: `${provider}_state` });
  }

  const accessToken = await exchangeCode(request, provider, code);
  if (!accessToken) return finish({ auth_error: `${provider}_exchange` });

  return finish({ connected: provider }, { name: TOKEN_COOKIE[provider], value: sealToken(provider, accessToken) });
}
