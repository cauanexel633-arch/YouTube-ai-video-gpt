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
  const trimmed=content.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");
  try{return JSON.parse(trimmed)}catch{
    const start=trimmed.indexOf("{"),end=trimmed.lastIndexOf("}");
    if(start>=0&&end>start)return JSON.parse(trimmed.slice(start,end+1));
    throw new Error("A resposta do modelo não contém JSON válido");
  }
}

async function acquireProviderSlot(provider:string,configuredLimit?:number) {
  const envLimit = provider==="nvidia" ? process.env.NVIDIA_RPM : process.env.OPENROUTER_RPM;
  const limit=Math.max(1,Number(configuredLimit??envLimit??20));
  for(let attempt=0;attempt<2;attempt++){
    const result=await db().query(
      "INSERT INTO provider_rate_limits(provider,window_start,request_count) VALUES($1,date_trunc('minute',now()),1) ON CONFLICT(provider,window_start) DO UPDATE SET request_count=provider_rate_limits.request_count+1 RETURNING request_count,window_start",
      [provider]
    );
    if(Number(result.rows[0].request_count)<=limit)return;
    const windowEnd=new Date(result.rows[0].window_start).getTime()+60000;
    await wait(Math.max(250,windowEnd-Date.now()+50));
  }
}

type Provider = { name:string; base:string; key:string; models:string[] };
function providers(requested:string|undefined,settings:Record<string,any>):Provider[] {
  const result:Provider[]=[];
  const nvidiaKey=process.env.NVIDIA_API_KEY;
  if(nvidiaKey){
    const model=process.env.NVIDIA_MODEL??"nvidia/nemotron-3.5-lightning-30b-a3b";
    result.push({name:"nvidia",base:(process.env.NVIDIA_BASE_URL??"https://integrate.api.nvidia.com/v1").replace(/\/$/,""),key:nvidiaKey,models:[requested?.startsWith("nvidia/")?requested:model]});
  }
  const openrouterKey=process.env.OPENROUTER_API_KEY;
  if(openrouterKey){
    result.push({name:"openrouter",base:(process.env.OPENROUTER_BASE_URL??"https://openrouter.ai/api/v1").replace(/\/$/,""),key:openrouterKey,models:modelCandidates(requested,settings)});
  }
  return result;
}

export async function askJSON<T>(system:string,user:string,model?:string):Promise<T>{
  const settings=await loadProviderSettings();
  const cacheTtl=Number(settings.cache_ttl_ms??process.env.AI_CACHE_TTL_MS??300000);
  const cacheEnabled=process.env.AI_CACHE_ENABLED!=="false"&&cacheTtl>0;
  const providerList=providers(model,settings);
  if(!providerList.length)throw Error("Nenhum provedor de IA configurado. Defina NVIDIA_API_KEY ou OPENROUTER_API_KEY.");
  const cacheKey=createHash("sha256").update(JSON.stringify([system,user,model,providerList.map(p=>[p.name,p.models]),settings.model,settings.fallback_models])).digest("hex");
  if(cacheEnabled){
    const cached=cacheGet<T>(cacheKey);
    if(cached!==undefined)return cached;
    try{
      const stored=await db().query("SELECT response FROM ai_response_cache WHERE cache_key=$1 AND expires_at>now()",[cacheKey]);
      if(stored.rowCount){cacheSet(cacheKey,stored.rows[0].response,cacheTtl);return stored.rows[0].response as T}
    }catch{/* Persistent cache is optional. */}
  }
  const timeout=Math.max(30000,Number(settings.timeout_ms??process.env.AI_TIMEOUT_MS??180000));
  const retries=Math.max(0,Math.min(3,Number(settings.retries??process.env.AI_RETRIES_PER_MODEL??1)));
  const failures:string[]=[];
  for(const provider of providerList){
    for(const candidate of provider.models){
      for(let attempt=0;attempt<=retries;attempt++){
        try{
          try{await acquireProviderSlot(provider.name,provider.name==="openrouter"?settings.rpm:undefined)}catch{/* Provider-side throttling remains the fallback. */}
          const isNvidia=provider.name==="nvidia";
          const response=await fetch(provider.base+"/chat/completions",{
            method:"POST",signal:AbortSignal.timeout(timeout),
            headers:{authorization:"Bearer "+provider.key,"content-type":"application/json",...(isNvidia?{}:{"HTTP-Referer":process.env.APP_URL??"http://localhost:3000","X-Title":"YouTube AI Video GPT"})},
            body:JSON.stringify({
              model:candidate,temperature:isNvidia?0.4:0.7,max_tokens:isNvidia?8192:undefined,
              ...(isNvidia?{chat_template_kwargs:{enable_thinking:false}}:{response_format:{type:"json_object"}}),
              messages:[{role:"system",content:system+"\n\nIMPORTANTE: Retorne exclusivamente um objeto JSON válido, sem markdown, comentários ou texto fora do JSON."},{role:"user",content:user}]
            })
          });
          if(!response.ok){
            const detail=(await response.text()).slice(0,1200);
            if(!isNvidia&&response.status===429&&detail.includes("free-models-per-day")){
              const resetHeader=response.headers.get("x-ratelimit-reset");
              const resetInBody=detail.match(/X-RateLimit-Reset[^0-9]*(\d{13})/i)?.[1];
              const resetAt=Number(resetHeader??resetInBody)||Date.now()+60*60*1000;
              throw new Error("OPENROUTER_DAILY_LIMIT_UNTIL="+resetAt+"; "+detail.slice(0,350));
            }
            failures.push(provider.name+"/"+candidate+" HTTP "+response.status+": "+detail.slice(0,350));
            if([400,401,403,404,422].includes(response.status))break;
            if(attempt<retries&&([408,429,500,502,503,504].includes(response.status))){await wait(1000*(2**attempt));continue}
            break;
          }
          const data=await response.json() as any;
          const content=data.choices?.[0]?.message?.content;
          if(typeof content!=="string"||!content.trim()){failures.push(provider.name+"/"+candidate+": resposta vazia ou incompatível");break}
          const parsed=parseJsonContent(content) as T;
          if(cacheEnabled){
            cacheSet(cacheKey,parsed,cacheTtl);
            try{
              await db().query("INSERT INTO ai_response_cache(cache_key,response,expires_at) VALUES($1,$2,now()+($3::bigint * interval '1 millisecond')) ON CONFLICT(cache_key) DO UPDATE SET response=EXCLUDED.response,expires_at=EXCLUDED.expires_at,created_at=now()",[cacheKey,JSON.stringify(parsed),String(cacheTtl)]);
            }catch{/* In-memory cache remains available. */}
          }
          return parsed;
        }catch(error){
          const message=error instanceof Error?error.message:String(error);
          if(message.includes("OPENROUTER_DAILY_LIMIT_UNTIL="))throw error;
          failures.push(provider.name+"/"+candidate+": "+message);
          if(attempt<retries)await wait(1000*(2**attempt));
        }
      }
    }
  }
  throw Error("Todos os provedores/modelos de IA falharam. "+failures.slice(-10).join(" | "));
}
