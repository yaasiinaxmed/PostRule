import { NextResponse } from "next/server";
import { isProvider, TOKEN_COOKIE } from "@/lib/oauth";

/** Disconnects GitHub or Netlify by clearing the sealed token cookie. */
export async function POST(_request: Request, { params }: RouteContext<"/api/auth/[provider]/logout">) {
  const { provider } = await params;
  if (!isProvider(provider)) return NextResponse.json({ error: "Unknown provider." }, { status: 404 });
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(TOKEN_COOKIE[provider], "", { path: "/", maxAge: 0 });
  return response;
}
