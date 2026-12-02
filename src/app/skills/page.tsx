"use client";import{useEffect,useState}from"react";
type Skill={id:string;name:string;description:string;category:string;version:string;enabled:boolean;authorized_agents:string[]};
export default function Skills(){const[items,S]=useState<Skill[]>([]);const[msg,M]=useState("");
async function load(){const r=await fetch("/api/skills");if(r.ok)S((await r.json()).skills)}
useEffect(()=>{load()},[]);
async function toggle(x:Skill){M("");const r=await fetch("/api/skills/"+x.id,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({enabled:!x.enabled})});const d=await r.json();if(!r.ok){M(d.error??"Falha ao atualizar");return}S(v=>v.map(y=>y.id===x.id?{...y,enabled:!x.enabled}:y))}
return <main className="shell"><header className="top"><a href="/">← Estúdio</a><span className="pill">Biblioteca de skills</span></header><h1>Skills dos agentes</h1><p>Ative ou desative instruções especializadas utilizadas pelo estúdio.</p>{msg&&<p className="error">{msg}</p>}<section className="panel jobs"><h2>{items.length} skills registradas</h2>{items.map(x=><article className="job" key={x.id}><div><b>{x.name}</b><small>{x.category} · v{x.version}</small><small>{x.description}</small><small>Agentes: {(x.authorized_agents??[]).join(", ")}</small></div><div><button onClick={()=>toggle(x)}>{x.enabled?"Desativar":"Ativar"}</button></div></article>)}</section></main>}
