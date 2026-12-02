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

async function acquireProviderSlot(configuredLimit?:number) {
  const limit=Math.max(1,Number(configuredLimit??process.env.OPENROUTER_RPM??30));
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
  const timeout=Number(settings.timeout_ms??process.env.AI_TIMEOUT_MS??90000);
  const retries=Math.max(0,Math.min(3,Number(settings.retries??process.env.AI_RETRIES_PER_MODEL??1)));
  const failures:string[]=[];
  for(const candidate of modelCandidates(model,settings)){
    for(let attempt=0;attempt<=retries;attempt++){
      try{
        try{await acquireProviderSlot(settings.rpm)}catch{/* Fall back to provider-side throttling if shared DB limiter is unavailable. */}
        const response=await fetch(base+"/chat/completions",{
          method:"POST",signal:AbortSignal.timeout(timeout),
          headers:{authorization:"Bearer "+key,"content-type":"application/json","HTTP-Referer":process.env.APP_URL??"http://localhost:3000","X-Title":"YouTube AI Video GPT"},
          body:JSON.stringify({model:candidate,temperature:.7,response_format:{type:"json_object"},messages:[{role:"system",content:system},{role:"user",content:user}]})
        });
        if(!response.ok){
          const detail=(await response.text()).slice(0,350);
          failures.push(candidate+" HTTP "+response.status+": "+detail);
          if([400,401,403].includes(response.status))break;
          if(attempt<retries&&(response.status===429||response.status>=500)){await wait(500*(2**attempt));continue}
          break;
        }
        const data=await response.json() as any;
        const content=data.choices?.[0]?.message?.content;
        if(typeof content!=="string"||!content.trim()){failures.push(candidate+": resposta vazia ou incompatível");break}
        const parsed=JSON.parse(content) as T;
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
        failures.push(candidate+": "+(error instanceof Error?error.message:String(error)));
        if(attempt<retries)await wait(500*(2**attempt));
      }
    }
  }
  throw Error("Todos os modelos OpenRouter falharam. "+failures.slice(-6).join(" | "));
}
