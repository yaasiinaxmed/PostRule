import { NextResponse, type NextRequest } from "next/server";
import { authorizeUrl, isProvider, newState, safeNextPath, secureCookies, STATE_COOKIE, STATE_MAX_AGE } from "@/lib/oauth";

/** Starts "Continue with GitHub / Netlify": redirects to the provider's consent screen. */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/auth/[provider]/start">) {
  const { provider } = await params;
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  if (!isProvider(provider)) return NextResponse.json({ error: "Unknown provider." }, { status: 404 });

  const state = newState();
  const target = authorizeUrl(request, provider, state);
  if (!target) {
    const back = new URL(next, request.url);
    back.searchParams.set("auth_error", `${provider}_not_configured`);
    return NextResponse.redirect(back);
  }

  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(STATE_COOKIE, `${provider}:${state}:${next}`, {
    httpOnly: true,
    secure: secureCookies(request),
    sameSite: "lax",
    path: "/api/auth",
    maxAge: STATE_MAX_AGE,
  });
  return response;
}
