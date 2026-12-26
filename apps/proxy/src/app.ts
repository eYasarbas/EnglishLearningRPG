import { Hono } from "hono";
import type { Context } from "hono";
import {
  InterpretRequest, InterpretResponse, NarrateRequest, NarrateResponse, PairRequest,
} from "@rpg/contracts";
import type { ProxyErrorCode, UsageResponse } from "@rpg/contracts";
import { worlds } from "@rpg/content";
import type { z } from "zod";
import { createToken, isValidToken, sameText } from "./auth";
import { NotBilled } from "./model";
import type { ModelProvider } from "./model";
import * as interpret from "./prompts/interpret.v1";
import * as narrate from "./prompts/narrate.v1";
import { costUsd, hasPrice } from "./usage";
import type { UsageStore } from "./usage";

export interface Services {
  provider: ModelProvider;
  usage: UsageStore;
  now: () => Date;
  config: {
    hasProviderKey: boolean;
    narrateModel: string;
    interpretModel: string;
    dailyLimitUsd: number;
    monthlyLimitUsd: number;
    pairingCode: string;
    tokenSecret: string;
    tokenVersion: string;
  };
}

const STATUS = {
  unauthorized: 401, invalid_request: 400, budget_exceeded: 429, model_failed: 502, not_configured: 503,
} as const satisfies Record<ProxyErrorCode, number>;

const fail = (error: ProxyErrorCode) => Response.json({ error }, { status: STATUS[error] });

export function isConfigured({ config: c }: Services): boolean {
  return c.hasProviderKey && c.pairingCode.length >= 20 && c.tokenSecret.length >= 32 &&
    c.dailyLimitUsd > 0 && c.monthlyLimitUsd > 0 && hasPrice(c.narrateModel) && hasPrice(c.interpretModel);
}

/** Every endpoint wraps its input in a fixed prompt and a fixed answer format, so a stolen token is worth little. */
export function createApp(services: (env: unknown) => Services) {
  const app = new Hono<{ Variables: { s: Services } }>();

  app.use("/v1/*", async (c, next) => {
    const s = services(c.env);
    if (!isConfigured(s)) return fail("not_configured");
    c.set("s", s);
    if (c.req.path !== "/v1/pair") {
      const token = c.req.header("authorization")?.replace(/^Bearer /, "") ?? "";
      if (!(await isValidToken(s.config.tokenSecret, s.config.tokenVersion, token))) return fail("unauthorized");
    }
    return next();
  });

  app.post("/v1/pair", async (c) => {
    const { config } = c.get("s");
    const body = PairRequest.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return fail("invalid_request");
    if (!(await sameText(config.tokenSecret, body.data.code, config.pairingCode))) return fail("unauthorized");
    return c.json({ token: await createToken(config.tokenSecret, config.tokenVersion) });
  });

  app.get("/v1/usage", async (c) => {
    const { usage, now, config } = c.get("s");
    return c.json({
      ...(await usage.spent(now())),
      dailyLimitUsd: config.dailyLimitUsd, monthlyLimitUsd: config.monthlyLimitUsd,
    } satisfies UsageResponse);
  });

  app.post("/v1/interpret", async (c) => {
    const s = c.get("s");
    const body = InterpretRequest.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return fail("invalid_request");
    return finish(c, run(s, "interpret", body.data.requestId, {
      model: s.config.interpretModel, promptVersion: interpret.version,
      system: interpret.system, user: interpret.user(body.data), schema: InterpretResponse, maxTokens: 2000,
    }));
  });

  app.post("/v1/narrate", async (c) => {
    const s = c.get("s");
    const body = NarrateRequest.safeParse(await c.req.json().catch(() => null));
    const world = body.success ? worlds[body.data.worldId] : undefined;
    if (!body.success || !world) return fail("invalid_request");
    // The app is newer than this Worker. A scene without its people would be told wrong, so the app uses its own text.
    if (body.data.castIds.some((id) => !world.characters.some((w) => w.id === id))) return fail("invalid_request");
    return finish(c, run(s, "narrate", body.data.requestId, {
      model: s.config.narrateModel, promptVersion: narrate.version,
      system: narrate.system(world), user: narrate.user(body.data, world), schema: NarrateResponse, maxTokens: 4000,
    }));
  });

  app.onError((error) => {
    // The message can hold player text or provider details, so only the type and the status are logged.
    console.error("proxy_error", error.name);
    // The key is wrong, may not use this model, or has no credit left (400 or 402). Sending the answer again would not help.
    if (error instanceof NotBilled && [400, 401, 402, 403, 404].includes(error.status)) return fail("not_configured");
    return fail("model_failed");
  });
  app.notFound(() => fail("invalid_request"));
  return app;
}

/** Lets a call that is already paid finish and be stored, also when the phone has hung up. */
function finish(c: Context, response: Promise<Response>): Promise<Response> {
  try {
    c.executionCtx.waitUntil(response.catch(() => undefined));
  } catch {
    // Outside a Worker, for example in tests, there is nothing to keep alive.
  }
  return response;
}

async function run<T extends z.ZodType>(
  { usage, now, config, provider }: Services, endpoint: string, requestId: string,
  call: { model: string; promptVersion: string; system: string; user: string; schema: T; maxTokens: number },
): Promise<Response> {
  const key = `${endpoint}:${requestId}`;
  const previous = await usage.previousResponse(key);
  if (previous) return new Response(previous, { headers: { "content-type": "application/json" } });

  const none = { input: 0, cached: 0, cacheWrite: 0, output: 0 };
  // A token is rarely shorter than two characters, so this is more than the call can cost.
  const reserveUsd = costUsd(call.model, {
    ...none, cacheWrite: Math.ceil((call.system.length + call.user.length) / 2), output: call.maxTokens,
  });
  const id = crypto.randomUUID();
  const fits = await usage.reserve(
    { id, requestKey: key, endpoint, model: call.model, promptVersion: call.promptVersion, reserveUsd },
    { dailyUsd: config.dailyLimitUsd, monthlyUsd: config.monthlyLimitUsd }, now());
  if (!fits) return fail("budget_exceeded");

  let answer;
  try {
    answer = await provider.complete(call);
  } catch (error) {
    // Without a clear answer the booking stays, because the call may have been billed.
    if (error instanceof NotBilled) await usage.settle(id, call.model, none, null);
    throw error;
  }
  const response = answer.value === null ? null : JSON.stringify(answer.value);
  // The answer is paid. If it cannot be booked, the reservation stays and the player still gets it.
  await usage.settle(id, call.model, answer.tokens, response).catch((error: unknown) => {
    console.error("settle_failed", error instanceof Error ? error.name : "unknown");
  });
  return response === null
    ? fail("model_failed")
    : new Response(response, { headers: { "content-type": "application/json" } });
}
