import {
  InterpretResponse, NarrateResponse, PairResponse, ProxyError, UsageResponse,
} from "@rpg/contracts";
import type { ProxyErrorCode } from "@rpg/contracts";
import type { Performer } from "@rpg/engine";
import type { z } from "zod";

const TIMEOUT_MS = 60_000;

export class ProxyFailure extends Error {
  constructor(readonly code: ProxyErrorCode | "offline" | "wrong_server") { super(code); }
}

/** Returns null for an address the token must not be sent to. */
export function cleanAddress(input: string): string | null {
  const url = input.trim().replace(/\/+$/, "");
  // Plain http is only for a proxy on the developer's own network.
  return /^https:\/\/[^\s/]+/.test(url) || (__DEV__ && /^http:\/\/[^\s/]+/.test(url)) ? url : null;
}

async function call<T extends z.ZodType>(
  url: string, schema: T, options: { token?: string; body?: unknown; signal?: AbortSignal },
): Promise<z.infer<T>> {
  const abort = new AbortController();
  const stop = () => abort.abort();
  const timer = setTimeout(stop, TIMEOUT_MS);
  if (options.signal?.aborted) stop();
  options.signal?.addEventListener("abort", stop);
  let status: number;
  let json: unknown;
  try {
    const response = await fetch(url, {
      method: options.body === undefined ? "GET" : "POST",
      headers: {
        "content-type": "application/json",
        ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: abort.signal,
    });
    status = response.status;
    json = await response.json().catch(() => {
      // An aborted download is a connection problem. Anything else that is not JSON is another server.
      throw new ProxyFailure(abort.signal.aborted ? "offline" : "wrong_server");
    });
  } catch (error) {
    throw error instanceof ProxyFailure ? error : new ProxyFailure("offline");
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", stop);
  }
  if (status !== 200) {
    const error = ProxyError.safeParse(json);
    throw new ProxyFailure(error.success ? error.data.error : "model_failed");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ProxyFailure("model_failed");
  return parsed.data;
}

export const pair = async (url: string, code: string) =>
  (await call(`${url}/v1/pair`, PairResponse, { body: { code } })).token;

type Proxy = { url: string; token: string };
export const usage = ({ url, token }: Proxy) => call(`${url}/v1/usage`, UsageResponse, { token });

export const proxyPerformer = ({ url, token }: Proxy): Performer => ({
  interpret: (body, signal) => call(`${url}/v1/interpret`, InterpretResponse, { token, body, signal }),
  narrate: (body, signal) => call(`${url}/v1/narrate`, NarrateResponse, { token, body, signal }),
});

const MESSAGES: Record<ProxyFailure["code"], string> = {
  offline: "Yeni sahne için internet gerekiyor. Kaydın güvende.",
  wrong_server: "Bu adresten beklenmeyen bir cevap geldi. Ayarlardaki sunucu adresini kontrol et.",
  budget_exceeded: "Bütçe sınırına ulaşıldı. Kaydın güvende, sınır yenilenince devam edebilirsin.",
  unauthorized: "Eşleştirme geçersiz. Ayarlardan telefonu yeniden eşleştir.",
  not_configured: "Sunucunun ayarları eksik, API anahtarı geçersiz ya da API kredisi bitmiş. README'deki kurulum adımlarına bak.",
  invalid_request: "Sunucu isteği kabul etmedi. Uygulama ile sunucu sürümü farklı olabilir.",
  model_failed: "Cevap işlenemedi. Yazdığın duruyor, yeniden gönderebilirsin.",
};
export const explain = (error: unknown) =>
  error instanceof ProxyFailure ? MESSAGES[error.code] : "Bir şeyler ters gitti. Kaydın güvende, yeniden dene.";
