import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import type { TokenUsage } from "./usage";

export interface ModelRequest<T extends z.ZodType> {
  model: string;
  /** Never changes between calls, so it can be cached. */
  system: string;
  user: string;
  schema: T;
  maxTokens: number;
}
export interface ModelAnswer<T> {
  /** null when the model refused, ran out of room or broke the schema. */
  value: T | null;
  tokens: TokenUsage;
}

/** The provider answered with an error before writing anything, so nothing was billed. */
export class NotBilled extends Error {
  constructor(readonly status: number) {
    super();
    this.name = `NotBilled_${status}`;
  }
}

/** One method per provider. A second provider only has to implement this. */
export interface ModelProvider {
  complete<T extends z.ZodType>(request: ModelRequest<T>): Promise<ModelAnswer<z.infer<T>>>;
}

/** Shorter than the timeout on the phone, so the phone always hears the result. */
const PROVIDER_TIMEOUT_MS = 45_000;

export function anthropicProvider(options: { apiKey: string; baseURL?: string }): ModelProvider {
  const client = new Anthropic({ ...options, maxRetries: 0, timeout: PROVIDER_TIMEOUT_MS });
  return {
    async complete({ model, system, user, schema, maxTokens }) {
      const message = await client.messages.create({
        model,
        max_tokens: maxTokens,
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: user }],
        output_config: { effort: "low", format: zodOutputFormat(schema) },
      }).catch((error: unknown) => {
        // A timeout has no status, and may still be billed.
        if (error instanceof Anthropic.APIError && error.status) throw new NotBilled(error.status);
        throw error;
      });
      const u = message.usage;
      const tokens = {
        input: u.input_tokens,
        cached: u.cache_read_input_tokens ?? 0,
        cacheWrite: u.cache_creation_input_tokens ?? 0,
        output: u.output_tokens,
      };
      const text = message.content.filter((b) => b.type === "text").at(-1)?.text;
      if (message.stop_reason !== "end_turn" || !text) return { value: null, tokens };
      const parsed = schema.safeParse(parseJson(text));
      return { value: parsed.success ? parsed.data : null, tokens };
    },
  };
}

function parseJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return null; }
}
