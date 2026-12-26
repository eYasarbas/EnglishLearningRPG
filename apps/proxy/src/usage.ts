import type { UsageResponse } from "@rpg/contracts";

export interface TokenUsage {
  input: number;
  cached: number;
  cacheWrite: number;
  output: number;
}

/** USD per million tokens, list prices checked on 2026-12-26. */
const PRICES: Record<string, TokenUsage> = {
  "claude-sonnet-5-6": { input: 2, cached: 0.1, cacheWrite: 2.5, output: 10 },
  "claude-haiku-5-5": { input: 0.1, cached: 0.01, cacheWrite: 0.125, output: 0.5 },
  "claude-opus-5-6": { input: 4, cached: 0.2, cacheWrite: 5, output: 20 },
};

export function costUsd(model: string, u: TokenUsage): number {
  const p = PRICES[model];
  // A model without a price would slip past the budget.
  if (!p) throw new Error(`No price for model ${model}. Add it to PRICES first.`);
  return (u.input * p.input + u.cached * p.cached + u.cacheWrite * p.cacheWrite + u.output * p.output) / 1e6;
}
export const hasPrice = (model: string) => model in PRICES;

export interface Attempt {
  id: string;
  /** The same for every attempt at one request. */
  requestKey: string;
  endpoint: string;
  model: string;
  promptVersion: string;
  /** The most this call can cost. */
  reserveUsd: number;
}
export interface Limits { dailyUsd: number; monthlyUsd: number }

export interface UsageStore {
  previousResponse(requestKey: string): Promise<string | null>;
  /**
   * Books the highest possible cost before the call, in one step with the check,
   * so parallel calls cannot pass the limit together. false when it does not fit.
   */
  reserve(attempt: Attempt, limits: Limits, now: Date): Promise<boolean>;
  /** Replaces the booking with the real cost. An attempt that is never settled stays booked. */
  settle(id: string, model: string, tokens: TokenUsage, response: string | null): Promise<void>;
  spent(now: Date): Promise<Pick<UsageResponse, "todayUsd" | "monthUsd">>;
}

const dayOf = (d: Date) => d.toISOString().slice(0, 10);
const monthStart = (d: Date) => `${dayOf(d).slice(0, 7)}-01`;

export function d1UsageStore(db: D1Database): UsageStore {
  return {
    async previousResponse(requestKey) {
      const row = await db.prepare("SELECT response FROM api_usage WHERE request_key = ? AND response IS NOT NULL")
        .bind(requestKey).first<{ response: string }>();
      return row?.response ?? null;
    },
    async reserve(a, limits, now) {
      const row = await db.prepare(
        `INSERT INTO api_usage (id, request_key, day, endpoint, model, prompt_version, cost_usd)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
         WHERE (SELECT COALESCE(SUM(cost_usd), 0) FROM api_usage WHERE day = ?3) + ?7 <= ?8
           AND (SELECT COALESCE(SUM(cost_usd), 0) FROM api_usage WHERE day >= ?9 AND day <= ?3) + ?7 <= ?10
         RETURNING id`,
      ).bind(a.id, a.requestKey, dayOf(now), a.endpoint, a.model, a.promptVersion, a.reserveUsd,
        limits.dailyUsd, monthStart(now), limits.monthlyUsd).first();
      return row !== null;
    },
    async settle(id, model, t, response) {
      await db.batch([
        db.prepare(
          `UPDATE api_usage SET input_tokens = ?, cached_tokens = ?, cache_write_tokens = ?, output_tokens = ?,
             cost_usd = ?, response = ? WHERE id = ?`,
        ).bind(t.input, t.cached, t.cacheWrite, t.output, costUsd(model, t), response, id),
        db.prepare(
          "UPDATE api_usage SET response = NULL WHERE response IS NOT NULL AND day < (SELECT date(day, '-1 day') FROM api_usage WHERE id = ?)",
        ).bind(id),
      ]);
    },
    async spent(now) {
      const row = await db.prepare(
        `SELECT COALESCE(SUM(cost_usd), 0) AS month,
                COALESCE(SUM(CASE WHEN day = ?1 THEN cost_usd END), 0) AS today
         FROM api_usage WHERE day >= ?2 AND day <= ?1`,
      ).bind(dayOf(now), monthStart(now)).first<{ month: number; today: number }>();
      return { todayUsd: row?.today ?? 0, monthUsd: row?.month ?? 0 };
    },
  };
}
