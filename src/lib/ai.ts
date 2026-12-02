import { createHash } from "node:crypto";

type CacheEntry = { expiresAt: number; value: unknown };
const responseCache = new Map<string, CacheEntry>();
const MAX_CACHE_ENTRIES = 300;

function cacheGet<T>(key: string): T | undefined {
  const entry = responseCache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) { responseCache.delete(key); return undefined; }
  return entry.value as T;
}

function cacheSet(key: string, value: unknown) {
  const ttl = Number(process.env.AI_CACHE_TTL_MS ?? 300000);
  if (ttl <= 0) return;
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = responseCache.keys().next().value;
    if (oldest) responseCache.delete(oldest);
  }
  responseCache.set(key, { value, expiresAt: Date.now() + ttl });
}

function modelCandidates(requested?: string) {
  const configured = (process.env.OPENROUTER_FALLBACK_MODELS ?? "")
    .split(",").map(value => value.trim()).filter(Boolean);
  return [...new Set([requested, process.env.OPENROUTER_MODEL, ...configured, "openrouter/free"].filter(Boolean) as string[])];
}

function wait(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function askJSON<T>(system: string, user: string, model?: string): Promise<T> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw Error("OPENROUTER_API_KEY não configurada");
  const cacheEnabled = process.env.AI_CACHE_ENABLED !== "false";
  const cacheKey = createHash("sha256").update(JSON.stringify([system, user, model])).digest("hex");
  if (cacheEnabled) {
    const cached = cacheGet<T>(cacheKey);
    if (cached !== undefined) return cached;
  }

  const base = (process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1").replace(/\/$/, "");
  const timeout = Number(process.env.AI_TIMEOUT_MS ?? 90000);
  const retries = Math.max(0, Math.min(3, Number(process.env.AI_RETRIES_PER_MODEL ?? 1)));
  const failures: string[] = [];

  for (const candidate of modelCandidates(model)) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await fetch(base + "/chat/completions", {
          method: "POST",
          signal: AbortSignal.timeout(timeout),
          headers: {
            authorization: "Bearer " + key,
            "content-type": "application/json",
            "HTTP-Referer": process.env.APP_URL ?? "http://localhost:3000",
            "X-Title": "YouTube AI Video GPT"
          },
          body: JSON.stringify({
            model: candidate,
            temperature: 0.7,
            response_format: { type: "json_object" },
            messages: [{ role: "system", content: system }, { role: "user", content: user }]
          })
        });

        if (!response.ok) {
          const detail = (await response.text()).slice(0, 350);
          failures.push(candidate + " HTTP " + response.status + ": " + detail);
          if ([400, 401, 403].includes(response.status)) break;
          if (attempt < retries && (response.status === 429 || response.status >= 500)) {
            await wait(500 * (2 ** attempt));
            continue;
          }
          break;
        }

        const data = await response.json() as any;
        const content = data.choices?.[0]?.message?.content;
        if (typeof content !== "string" || !content.trim()) {
          failures.push(candidate + ": resposta vazia ou incompatível");
          break;
        }
        const parsed = JSON.parse(content) as T;
        if (cacheEnabled) cacheSet(cacheKey, parsed);
        return parsed;
      } catch (error) {
        failures.push(candidate + ": " + (error instanceof Error ? error.message : String(error)));
        if (attempt < retries) await wait(500 * (2 ** attempt));
      }
    }
  }

  throw Error("Todos os modelos OpenRouter falharam. " + failures.slice(-6).join(" | "));
}
