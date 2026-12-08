import "server-only";
import type { GeneratedBy, StatusReport } from "./types";

export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";
/** Inexpensive default that handles structured outputs well. */
export const DEFAULT_OPENAI_MODEL = "gpt-5.4-mini";

export type AIProvider = "anthropic" | "openai";

export interface AIConfig {
  provider: AIProvider | null;
  apiKey: string | null;
  baseURL: string | undefined;
  model: string;
  mode: StatusReport["ai"]["mode"];
  generatedBy: GeneratedBy;
  /** Offline heuristics are only permitted outside production (or when explicitly opted in). */
  offlineAllowed: boolean;
  message: string;
}

interface Credentials {
  apiKey: string;
  baseURL: string | undefined;
}

const env = (name: string) => process.env[name]?.trim() || undefined;

function anthropicCredentials(): Credentials | null {
  const apiKey = env("AI_GATEWAY_API_KEY") ?? env("ANTHROPIC_API_KEY");
  return apiKey ? { apiKey, baseURL: env("AI_GATEWAY_BASE_URL") ?? env("ANTHROPIC_BASE_URL") } : null;
}

function openaiCredentials(): Credentials | null {
  const apiKey = env("OPENAI_API_KEY");
  return apiKey ? { apiKey, baseURL: env("OPENAI_BASE_URL") } : null;
}

/**
 * AI provider configuration.
 *
 * - Netlify AI Gateway (credit-based plans) injects ANTHROPIC_* and OPENAI_* credentials into
 *   functions after the first production deploy; `netlify dev` does the same for a linked site.
 * - Otherwise set OPENAI_API_KEY (calls OpenAI directly) or ANTHROPIC_API_KEY / AI_GATEWAY_API_KEY.
 * - POSTRULE_AI_PROVIDER=openai|anthropic picks one when both are available (default: anthropic).
 */
export function getAIConfig(): AIConfig {
  const offlineAllowed = process.env.NODE_ENV !== "production" || process.env.POSTRULE_ALLOW_OFFLINE_AI === "true";
  const anthropic = anthropicCredentials();
  const openai = openaiCredentials();
  const preferred = env("POSTRULE_AI_PROVIDER");

  const provider: AIProvider | null =
    preferred === "openai" && openai
      ? "openai"
      : preferred === "anthropic" && anthropic
        ? "anthropic"
        : anthropic
          ? "anthropic"
          : openai
            ? "openai"
            : null;

  if (provider) {
    const creds = (provider === "openai" ? openai : anthropic) as Credentials;
    const model =
      provider === "openai"
        ? (env("POSTRULE_OPENAI_MODEL") ?? DEFAULT_OPENAI_MODEL)
        : (env("POSTRULE_AI_MODEL") ?? DEFAULT_ANTHROPIC_MODEL);
    const viaNetlify = Boolean(env("NETLIFY_AI_GATEWAY_KEY")) || (creds.baseURL ? /netlify/i.test(creds.baseURL) : false);
    const vendor = provider === "openai" ? "OpenAI" : "Anthropic";
    return {
      provider,
      apiKey: creds.apiKey,
      baseURL: creds.baseURL,
      model,
      mode: viaNetlify ? "netlify_ai_gateway" : provider === "openai" ? "openai" : "custom_gateway",
      generatedBy: viaNetlify || provider === "anthropic" ? "ai_gateway" : "openai",
      offlineAllowed,
      message: viaNetlify ? `Netlify AI Gateway connected (${vendor} ${model}).` : `${vendor} connected (${model}).`,
    };
  }

  return {
    provider: null,
    apiKey: null,
    baseURL: undefined,
    model: env("POSTRULE_OPENAI_MODEL") ?? DEFAULT_OPENAI_MODEL,
    mode: offlineAllowed ? "offline_heuristic" : "unavailable",
    generatedBy: "offline_heuristic",
    offlineAllowed,
    message: offlineAllowed
      ? "No AI credentials found, so checks use the local offline heuristic. Set OPENAI_API_KEY or run `netlify dev` on a linked site."
      : "AI isn't configured yet. Set OPENAI_API_KEY on the site, or enable Netlify AI Gateway (credit-based plans), then redeploy.",
  };
}
