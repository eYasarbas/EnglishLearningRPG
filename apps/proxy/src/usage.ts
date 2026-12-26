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

export interface UsageRow {
  requestId: string;
  endpoint: string;
  model: string;
  promptVersion: string;
  tokens: TokenUsage;
  /** null when the model was paid but gave nothing usable. */
  response: string | null;
}

export interface UsageStore {
  previousResponse(requestId: string): Promise<string | null>;
  record(row: UsageRow, now: Date): Promise<void>;
  spent(now: Date): Promise<Pick<UsageResponse, "todayUsd" | "monthUsd">>;
}

const dayOf = (d: Date) => d.toISOString().slice(0, 10);

export function d1UsageStore(db: D1Database): UsageStore {
  return {
    async previousResponse(requestId) {
      const row = await db.prepare("SELECT response FROM api_usage WHERE request_id = ?")
        .bind(requestId).first<{ response: string | null }>();
      return row?.response ?? null;
    },
    async record(row, now) {
      const { tokens: t } = row;
      await db.batch([
        // A failed attempt with the same id adds to the cost instead of hiding it.
        db.prepare(
          `INSERT INTO api_usage VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (request_id) DO UPDATE SET
             input_tokens = input_tokens + excluded.input_tokens,
             cached_tokens = cached_tokens + excluded.cached_tokens,
             cache_write_tokens = cache_write_tokens + excluded.cache_write_tokens,
             output_tokens = output_tokens + excluded.output_tokens,
             cost_usd = cost_usd + excluded.cost_usd,
             response = COALESCE(excluded.response, response)`,
        ).bind(row.requestId, dayOf(now), row.endpoint, row.model, row.promptVersion,
          t.input, t.cached, t.cacheWrite, t.output, costUsd(row.model, t), row.response),
        db.prepare("UPDATE api_usage SET response = NULL WHERE response IS NOT NULL AND day < ?")
          .bind(dayOf(new Date(now.getTime() - 86_400_000))),
      ]);
    },
    async spent(now) {
      const today = dayOf(now);
      const row = await db.prepare(
        `SELECT COALESCE(SUM(cost_usd), 0) AS month,
                COALESCE(SUM(CASE WHEN day = ?1 THEN cost_usd END), 0) AS today
         FROM api_usage WHERE day >= ?2 AND day <= ?1`,
      ).bind(today, `${today.slice(0, 7)}-01`).first<{ month: number; today: number }>();
      return { todayUsd: row?.today ?? 0, monthUsd: row?.month ?? 0 };
    },
  };
}
