import { createApp } from "./app";
import { anthropicProvider } from "./model";
import { d1UsageStore } from "./usage";

interface Env {
  DB: D1Database;
  ANTHROPIC_API_KEY?: string;
  /** Only for local tests against a fake API. */
  ANTHROPIC_BASE_URL?: string;
  PAIRING_CODE?: string;
  TOKEN_SECRET?: string;
  NARRATE_MODEL: string;
  INTERPRET_MODEL: string;
  DAILY_LIMIT_USD: string;
  MONTHLY_LIMIT_USD: string;
  TOKEN_VERSION: string;
}

export default createApp((raw) => {
  const env = raw as Env;
  return {
    provider: anthropicProvider({
      apiKey: env.ANTHROPIC_API_KEY ?? "missing",
      ...(env.ANTHROPIC_BASE_URL ? { baseURL: env.ANTHROPIC_BASE_URL } : {}),
    }),
    usage: d1UsageStore(env.DB),
    now: () => new Date(),
    config: {
      hasProviderKey: Boolean(env.ANTHROPIC_API_KEY),
      narrateModel: env.NARRATE_MODEL,
      interpretModel: env.INTERPRET_MODEL,
      dailyLimitUsd: Number(env.DAILY_LIMIT_USD),
      monthlyLimitUsd: Number(env.MONTHLY_LIMIT_USD),
      pairingCode: env.PAIRING_CODE ?? "",
      tokenSecret: env.TOKEN_SECRET ?? "",
      tokenVersion: env.TOKEN_VERSION,
    },
  };
});
