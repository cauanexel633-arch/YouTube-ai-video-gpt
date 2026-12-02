"use client";
import { useEffect,useState } from "react";
type Asset={id:string;kind:string;storage_key:string;content_type:string;size_bytes:number;metadata:any;created_at:string;production_id:string;theme:string;url:string|null};
export default function AssetsPage(){
 const [assets,setAssets]=useState<Asset[]>([]),[error,setError]=useState("Carregando assets…");
 useEffect(()=>{fetch("/api/assets").then(async r=>{const d=await r.json();if(r.status===401){location.assign("/login");return}if(!r.ok)throw Error(d.error);setAssets(d.assets);setError("")}).catch(e=>setError(e.message))},[]);
 return <main style={{maxWidth:1100,margin:"36px auto",padding:20,color:"#edf2f7"}}><a href="/" style={{color:"#e8b45b"}}>← Voltar ao estúdio</a><h1>Biblioteca de assets</h1><p>Arquivos gerados pelas suas produções, com links temporários do storage.</p>{error&&<p>{error}</p>}<div style={{display:"grid",gap:12}}>{assets.map(a=><article key={a.id} style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto",gap:16,alignItems:"center",background:"#172536",padding:16,borderRadius:10}}><div><b>{a.kind}</b><p style={{margin:"5px 0"}}>{a.theme}</p><small>{a.content_type} · {Math.max(1,Math.round(Number(a.size_bytes??0)/1024))} KB · {new Date(a.created_at).toLocaleString("pt-BR")}</small><p><code>{a.storage_key}</code></p></div><div>{a.url?<a href={a.url} target="_blank" rel="noreferrer" style={{color:"#e8b45b"}}>Abrir arquivo ↗</a>:<small>Arquivo indisponível no storage</small>}</div></article>)}</div>{!error&&!assets.length&&<p>Nenhum asset encontrado.</p>}</main>
}
