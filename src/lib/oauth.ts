import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * "Continue with GitHub / Netlify" sign-in (OAuth authorization code flow).
 *
 * The access token never reaches the browser's JavaScript and is never stored server-side:
 * it lives in an AES-256-GCM encrypted, HTTP-only cookie that is sent back with same-site
 * API requests and forwarded only to api.github.com or api.netlify.com.
 */

export type Provider = "github" | "netlify";

interface ProviderSpec {
  label: string;
  authorizeUrl: string;
  tokenUrl: string;
  clientIdEnv: string;
  clientSecretEnv: string;
  /** Extra authorize params (scopes). */
  authorizeParams: Record<string, string>;
  /** Extra token-exchange params. */
  tokenParams: Record<string, string>;
}

const PROVIDERS: Record<Provider, ProviderSpec> = {
  github: {
    label: "GitHub",
    authorizeUrl: "https://github.com/login/oauth/authorize",
    tokenUrl: "https://github.com/login/oauth/access_token",
    clientIdEnv: "POSTRULE_GITHUB_CLIENT_ID",
    clientSecretEnv: "POSTRULE_GITHUB_CLIENT_SECRET",
    // OAuth Apps need `repo` to read private repositories. A GitHub App client ID also works here;
    // GitHub then ignores the scope and grants only the app's (read-only) permissions.
    authorizeParams: { scope: process.env.POSTRULE_GITHUB_SCOPE?.trim() || "repo read:user", allow_signup: "false" },
    tokenParams: {},
  },
  netlify: {
    label: "Netlify",
    authorizeUrl: "https://app.netlify.com/authorize",
    tokenUrl: "https://api.netlify.com/oauth/token",
    clientIdEnv: "POSTRULE_NETLIFY_CLIENT_ID",
    clientSecretEnv: "POSTRULE_NETLIFY_CLIENT_SECRET",
    authorizeParams: { response_type: "code" },
    tokenParams: { grant_type: "authorization_code" },
  },
};

export const TOKEN_COOKIE: Record<Provider, string> = {
  github: "postrule_github",
  netlify: "postrule_netlify",
};
export const STATE_COOKIE = "postrule_oauth_state";
/** How long a connection lasts before the user is asked to connect again. */
export const TOKEN_MAX_AGE = 60 * 60 * 12;
export const STATE_MAX_AGE = 60 * 10;

export function isProvider(value: string): value is Provider {
  return value === "github" || value === "netlify";
}

export function providerLabel(provider: Provider): string {
  return PROVIDERS[provider].label;
}

interface Credentials {
  clientId: string;
  clientSecret: string;
}

function credentials(provider: Provider): Credentials | null {
  const spec = PROVIDERS[provider];
  const clientId = process.env[spec.clientIdEnv]?.trim();
  const clientSecret = process.env[spec.clientSecretEnv]?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/** True when this deployment has an OAuth app configured for the provider. */
export function oauthAvailable(provider: Provider): boolean {
  return credentials(provider) !== null;
}

function key(provider: Provider, creds: Credentials): Buffer {
  const secret = process.env.POSTRULE_SESSION_SECRET?.trim() || creds.clientSecret;
  return createHash("sha256").update(`postrule:${provider}:${secret}`).digest();
}

function encrypt(provider: Provider, creds: Credentials, plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(provider, creds), iv);
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

function decrypt(provider: Provider, creds: Credentials, sealed: string): string | null {
  try {
    const raw = Buffer.from(sealed, "base64url");
    if (raw.length < 29) return null;
    const decipher = createDecipheriv("aes-256-gcm", key(provider, creds), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function sealToken(provider: Provider, token: string): string {
  const creds = credentials(provider);
  if (!creds) throw new Error(`${providerLabel(provider)} sign-in is not configured.`);
  return encrypt(provider, creds, token);
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return null;
}

/** The provider token from the encrypted sign-in cookie, or null when not connected. */
export function cookieToken(request: Request, provider: Provider): string | null {
  const creds = credentials(provider);
  if (!creds) return null;
  const sealed = readCookie(request, TOKEN_COOKIE[provider]);
  return sealed ? decrypt(provider, creds, sealed) : null;
}

/** Only same-origin relative paths are allowed as the post-sign-in destination. */
export function safeNextPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  return value.slice(0, 2000);
}

export function newState(): string {
  return randomBytes(24).toString("base64url");
}

export function statesMatch(expected: string, actual: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function publicOrigin(request: Request): string {
  const configured = process.env.POSTRULE_PUBLIC_URL?.trim();
  return configured ? configured.replace(/\/+$/, "") : new URL(request.url).origin;
}

export function redirectUri(request: Request, provider: Provider): string {
  return `${publicOrigin(request)}/api/auth/${provider}/callback`;
}

export function authorizeUrl(request: Request, provider: Provider, state: string): string | null {
  const creds = credentials(provider);
  if (!creds) return null;
  const spec = PROVIDERS[provider];
  const url = new URL(spec.authorizeUrl);
  url.search = new URLSearchParams({
    client_id: creds.clientId,
    redirect_uri: redirectUri(request, provider),
    state,
    ...spec.authorizeParams,
  }).toString();
  return url.toString();
}

/** Exchanges the authorization code for an access token. Returns null on any failure. */
export async function exchangeCode(request: Request, provider: Provider, code: string): Promise<string | null> {
  const creds = credentials(provider);
  if (!creds) return null;
  const spec = PROVIDERS[provider];
  try {
    const response = await fetch(spec.tokenUrl, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "PostRule" },
      body: new URLSearchParams({
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        code,
        redirect_uri: redirectUri(request, provider),
        ...spec.tokenParams,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { access_token?: unknown };
    return typeof body.access_token === "string" && body.access_token.length > 0 ? body.access_token : null;
  } catch {
    return null;
  }
}

export function secureCookies(request: Request): boolean {
  return publicOrigin(request).startsWith("https://");
}
