"use client";
import { useEffect, useState } from "react";

type Settings={model:string;fallback_models:string[];rpm:number;timeout_ms:number;retries:number;cache_ttl_ms:number};
const defaults:Settings={model:"openrouter/free",fallback_models:["openrouter/free"],rpm:30,timeout_ms:90000,retries:1,cache_ttl_ms:300000};
export default function ProviderSettings(){
 const [settings,setSettings]=useState<Settings>(defaults),[fallback,setFallback]=useState("openrouter/free"),[message,setMessage]=useState("Carregando…"),[busy,setBusy]=useState(false);
 useEffect(()=>{fetch("/api/providers").then(async r=>{const d=await r.json();if(r.status===401){location.assign("/login");return}if(!r.ok)throw Error(d.error);setSettings({...defaults,...d.config});setFallback((d.config.fallback_models??defaults.fallback_models).join(", "));setMessage("Configurações carregadas.")}).catch(e=>setMessage(e.message))},[]);
 function update<K extends keyof Settings>(key:K,value:Settings[K]){setSettings(old=>({...old,[key]:value}))}
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage("");try{const payload={...settings,fallback_models:fallback.split(",").map(x=>x.trim()).filter(Boolean)};const r=await fetch("/api/providers",{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw Error(d.error);setSettings({...defaults,...d.config});setFallback(d.config.fallback_models.join(", "));setMessage("Configurações salvas no Neon. A chave da API continua somente no ambiente do servidor.")}catch(e){setMessage(e instanceof Error?e.message:"Falha ao salvar")}finally{setBusy(false)}}
 return <main style={{maxWidth:850,margin:"36px auto",padding:20,color:"#edf2f7"}}><a href="/" style={{color:"#e8b45b"}}>← Voltar ao estúdio</a><h1>Provedores de IA</h1><p>Configure modelos e limites de execução. A chave OPENROUTER_API_KEY não é exibida nem armazenada por esta tela.</p><form onSubmit={save} style={{display:"grid",gap:16,background:"#172536",padding:24,borderRadius:14}}>
 <label>Modelo principal<input value={settings.model} onChange={e=>update("model",e.target.value)} required /></label>
 <label>Modelos de fallback (separados por vírgula)<textarea rows={3} value={fallback} onChange={e=>setFallback(e.target.value)} /></label>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:14}}>
 <label>Limite global · req/min<input type="number" min="1" max="120" value={settings.rpm} onChange={e=>update("rpm",Number(e.target.value))}/></label>
 <label>Timeout · ms<input type="number" min="10000" max="180000" step="1000" value={settings.timeout_ms} onChange={e=>update("timeout_ms",Number(e.target.value))}/></label>
 <label>Tentativas por modelo<input type="number" min="0" max="3" value={settings.retries} onChange={e=>update("retries",Number(e.target.value))}/></label>
 <label>Cache TTL · ms<input type="number" min="0" max="86400000" step="1000" value={settings.cache_ttl_ms} onChange={e=>update("cache_ttl_ms",Number(e.target.value))}/></label>
 </div><button disabled={busy}>{busy?"Salvando…":"Salvar configurações"}</button><p aria-live="polite">{message}</p></form><style jsx>{`label{display:grid;gap:7px}input,textarea{width:100%;box-sizing:border-box;padding:11px;border:1px solid #526579;border-radius:8px;background:#0d1724;color:white}button{padding:12px;border:0;border-radius:8px;background:#e8b45b;color:#17212d;font-weight:700}`}</style></main>
}
