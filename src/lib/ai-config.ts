import "server-only";
import type { StatusReport } from "./types";

export const DEFAULT_MODEL = "claude-opus-5-5";

export interface AIConfig {
  apiKey: string | null;
  baseURL: string | undefined;
  model: string;
  mode: StatusReport["ai"]["mode"];
  /** Offline heuristics are only permitted outside production (or when explicitly opted in). */
  offlineAllowed: boolean;
  message: string;
}

/**
 * Netlify AI Gateway configuration.
 *
 * On Netlify (credit-based plans, after the first production deploy) the AI Gateway injects
 * ANTHROPIC_API_KEY + ANTHROPIC_BASE_URL into every function — Next.js route handlers included —
 * and `netlify dev` injects them locally for a linked site. AI_GATEWAY_API_KEY / AI_GATEWAY_BASE_URL
 * take precedence when you want to pass gateway credentials explicitly.
 */
export function getAIConfig(): AIConfig {
  const explicitKey = process.env.AI_GATEWAY_API_KEY?.trim() || null;
  const injectedKey = process.env.ANTHROPIC_API_KEY?.trim() || null;
  const apiKey = explicitKey ?? injectedKey;
  const baseURL = process.env.AI_GATEWAY_BASE_URL?.trim() || process.env.ANTHROPIC_BASE_URL?.trim() || undefined;
  const model = process.env.POSTRULE_AI_MODEL?.trim() || DEFAULT_MODEL;
  const offlineAllowed =
    process.env.NODE_ENV !== "production" || process.env.POSTRULE_ALLOW_OFFLINE_AI === "true";

  if (apiKey) {
    const viaNetlify =
      Boolean(process.env.NETLIFY_AI_GATEWAY_KEY) || (baseURL ? /netlify/i.test(baseURL) : false);
    return {
      apiKey,
      baseURL,
      model,
      mode: viaNetlify ? "netlify_ai_gateway" : "custom_gateway",
      offlineAllowed,
      message: viaNetlify
        ? `Netlify AI Gateway connected (${model}).`
        : `AI configured via ${explicitKey ? "AI_GATEWAY_API_KEY" : "ANTHROPIC_API_KEY"} (${model}).`,
    };
  }

  if (offlineAllowed) {
    return {
      apiKey: null,
      baseURL,
      model,
      mode: "offline_heuristic",
      offlineAllowed,
      message:
        "AI_GATEWAY_API_KEY is not set — using the local offline heuristic engine. Run `netlify dev` on a linked site to use Netlify AI Gateway.",
    };
  }

  return {
    apiKey: null,
    baseURL,
    model,
    mode: "unavailable",
    offlineAllowed,
    message:
      "Netlify AI Gateway is not available yet. It activates after the site's first production deploy on a credit-based plan — redeploy, then reload.",
  };
}
