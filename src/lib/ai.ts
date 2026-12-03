import { createHash } from "node:crypto";
import { db } from "./db";

type CacheEntry = { expiresAt: number; value: unknown };
const responseCache = new Map<string, CacheEntry>();
const MAX_CACHE_ENTRIES = 300;
let providerSettingsCache: { expiresAt:number; value:Record<string,any> } | null = null;

async function loadProviderSettings(): Promise<Record<string,any>> {
  if (providerSettingsCache && providerSettingsCache.expiresAt > Date.now()) return providerSettingsCache.value;
  try {
    const q = await db().query("SELECT config FROM provider_configs WHERE provider=$1 AND capability=$2 AND enabled=true LIMIT 1", ["openrouter","chat"]);
    const value = (q.rows[0]?.config ?? {}) as Record<string,any>;
    providerSettingsCache = { value, expiresAt: Date.now()+30000 };
    return value;
  } catch { return {}; }
}
function cacheGet<T>(key: string): T | undefined {
  const entry = responseCache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) { responseCache.delete(key); return undefined; }
  return entry.value as T;
}
function cacheSet(key: string, value: unknown, configuredTtl?: number) {
  const ttl = Number(configuredTtl ?? process.env.AI_CACHE_TTL_MS ?? 300000);
  if (ttl <= 0) return;
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = responseCache.keys().next().value;
    if (oldest) responseCache.delete(oldest);
  }
  responseCache.set(key, { value, expiresAt: Date.now()+ttl });
}
function modelCandidates(requested?: string, settings:Record<string,any>={}) {
  const configured = [...(Array.isArray(settings.fallback_models)?settings.fallback_models:[]),...(process.env.OPENROUTER_FALLBACK_MODELS??"").split(",")].map(value=>String(value).trim()).filter(Boolean);
  return [...new Set([requested,settings.model,process.env.OPENROUTER_MODEL,...configured,"openrouter/free"].filter(Boolean) as string[])];
}
function wait(ms:number) { return new Promise(resolve=>setTimeout(resolve,ms)); }
function parseJsonContent(content:string):unknown {
  const trimmed=content.trim().replace(/^\`\`\`(?:json)?\s*/i,"").replace(/\s*\`\`\`$/,"");
  try{return JSON.parse(trimmed)}catch{
    const start=trimmed.indexOf("{"),end=trimmed.lastIndexOf("}");
    if(start>=0&&end>start)return JSON.parse(trimmed.slice(start,end+1));
    throw new Error("A resposta do modelo não contém JSON válido");
  }
}

async function acquireProviderSlot(configuredLimit?:number) {
  const limit=Math.max(1,Number(configuredLimit??process.env.OPENROUTER_RPM??20));
  for(let attempt=0;attempt<2;attempt++){
    const result=await db().query(
      "INSERT INTO provider_rate_limits(provider,window_start,request_count) VALUES($1,date_trunc('minute',now()),1) ON CONFLICT(provider,window_start) DO UPDATE SET request_count=provider_rate_limits.request_count+1 RETURNING request_count,window_start",
      ["openrouter"]
    );
    if(Number(result.rows[0].request_count)<=limit)return;
    const windowEnd=new Date(result.rows[0].window_start).getTime()+60000;
    await wait(Math.max(250,windowEnd-Date.now()+50));
  }
}

export async function askJSON<T>(system:string,user:string,model?:string):Promise<T>{
  const key=process.env.OPENROUTER_API_KEY;
  if(!key)throw Error("OPENROUTER_API_KEY não configurada");
  const settings=await loadProviderSettings();
  const cacheTtl=Number(settings.cache_ttl_ms??process.env.AI_CACHE_TTL_MS??300000);
  const cacheEnabled=process.env.AI_CACHE_ENABLED!=="false"&&cacheTtl>0;
  const cacheKey=createHash("sha256").update(JSON.stringify([system,user,model,settings.model,settings.fallback_models])).digest("hex");
  if(cacheEnabled){
    const cached=cacheGet<T>(cacheKey);
    if(cached!==undefined)return cached;
    try{
      const stored=await db().query("SELECT response FROM ai_response_cache WHERE cache_key=$1 AND expires_at>now()",[cacheKey]);
      if(stored.rowCount){cacheSet(cacheKey,stored.rows[0].response,cacheTtl);return stored.rows[0].response as T}
    }catch{/* Persistent cache remains optional until migration 0008 is applied. */}
  }
  const base=(process.env.OPENROUTER_BASE_URL??"https://openrouter.ai/api/v1").replace(/\/$/,"");
  // Allow long-context/free models enough time to return complete JSON. Can be tuned per provider in DB or env.
  const timeout=Math.max(30000,Number(settings.timeout_ms??process.env.AI_TIMEOUT_MS??180000));
  const retries=Math.max(1,Math.min(3,Number(settings.retries??process.env.AI_RETRIES_PER_MODEL??2)));
  const failures:string[]=[];
  for(const candidate of modelCandidates(model,settings)){
    for(let attempt=0;attempt<=retries;attempt++){
      try{
        try{await acquireProviderSlot(settings.rpm)}catch{/* Provider-side throttling remains the fallback if shared limiter is unavailable. */}
        const response=await fetch(base+"/chat/completions",{
          method:"POST",signal:AbortSignal.timeout(timeout),
          headers:{authorization:"Bearer "+key,"content-type":"application/json","HTTP-Referer":process.env.APP_URL??"http://localhost:3000","X-Title":"YouTube AI Video GPT"},
          body:JSON.stringify({model:candidate,temperature:.7,response_format:{type:"json_object"},messages:[{role:"system",content:system},{role:"user",content:user}]})
        });
        if(!response.ok){
          const detail=(await response.text()).slice(0,1200);
          if(response.status===429 && detail.includes("free-models-per-day")){
            const resetHeader=response.headers.get("x-ratelimit-reset");
            const resetInBody=detail.match(/X-RateLimit-Reset[^0-9]*(\\d{13})/i)?.[1];
            const resetAt=Number(resetHeader??resetInBody)||Date.now()+60*60*1000;
            throw new Error("OPENROUTER_DAILY_LIMIT_UNTIL="+resetAt+"; "+detail.slice(0,350));
          }
          failures.push(candidate+" HTTP "+response.status+": "+detail.slice(0,350));
          if([400,401,403].includes(response.status))break;
          if(attempt<retries&&([408,429,500,502,503,504].includes(response.status))){await wait(1000*(2**attempt));continue}
          break;
        }
        const data=await response.json() as any;
        const content=data.choices?.[0]?.message?.content;
        if(typeof content!=="string"||!content.trim()){failures.push(candidate+": resposta vazia ou incompatível");break}
        const parsed=parseJsonContent(content) as T;
        if(cacheEnabled){
          cacheSet(cacheKey,parsed,cacheTtl);
          try{
            await db().query(
              "INSERT INTO ai_response_cache(cache_key,response,expires_at) VALUES($1,$2,now()+($3::bigint * interval '1 millisecond')) ON CONFLICT(cache_key) DO UPDATE SET response=EXCLUDED.response,expires_at=EXCLUDED.expires_at,created_at=now()",
              [cacheKey,JSON.stringify(parsed),String(cacheTtl)]
            );
          }catch{/* In-memory cache remains available if migration or database cache is unavailable. */}
        }
        return parsed;
      }catch(error){
        const message=error instanceof Error?error.message:String(error);
        if(message.includes("OPENROUTER_DAILY_LIMIT_UNTIL="))throw error;
        failures.push(candidate+": "+message);
        if(attempt<retries)await wait(1000*(2**attempt)+Math.floor(Math.random()*400));
      }
    }
  }
  throw Error("Todos os modelos OpenRouter falharam após tentativas e fallbacks. "+failures.slice(-8).join(" | "));
}
