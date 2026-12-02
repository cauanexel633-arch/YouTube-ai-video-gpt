"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage(){
  const router=useRouter();
  const [mode,setMode]=useState<"login"|"register">("login");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [displayName,setDisplayName]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function submit(event:React.FormEvent){
    event.preventDefault();setBusy(true);setError("");
    try{
      const response=await fetch("/api/auth/"+mode,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email,password,display_name:displayName})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error??"Não foi possível autenticar");
      router.replace("/");
    }catch(e){setError(e instanceof Error?e.message:"Falha de autenticação")}
    finally{setBusy(false)}
  }
  return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#0b1420",color:"#edf2f7"}}>
    <form onSubmit={submit} style={{width:"min(100%,420px)",background:"#172536",padding:28,borderRadius:16,display:"grid",gap:14}}>
      <a href="/" style={{color:"#e8b45b"}}>← YouTube AI Video GPT</a>
      <h1>{mode==="login"?"Entrar no estúdio":"Criar conta"}</h1>
      <p>Suas produções ficam separadas por conta.</p>
      {mode==="register"&&<label>Nome<input required value={displayName} onChange={e=>setDisplayName(e.target.value)} /></label>}
      <label>E-mail<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} /></label>
      <label>Senha<input type="password" required minLength={mode==="register"?10:1} autoComplete={mode==="login"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)} /></label>
      {mode==="register"&&<small>A senha deve ter pelo menos 10 caracteres.</small>}
      {error&&<p role="alert" style={{color:"#ff9d9d"}}>{error}</p>}
      <button disabled={busy}>{busy?"Aguarde…":mode==="login"?"Entrar":"Criar conta"}</button>
      <button type="button" onClick={()=>{setMode(mode==="login"?"register":"login");setError("")}} style={{background:"transparent",color:"#e8b45b"}}>{mode==="login"?"Ainda não tem conta? Criar conta":"Já tem conta? Entrar"}</button>
    </form>
    <style jsx>{`label{display:grid;gap:6px}input{padding:12px;border-radius:8px;border:1px solid #526579;background:#0d1724;color:white}button{padding:12px;border:0;border-radius:8px;background:#e8b45b;color:#17212d;font-weight:700;cursor:pointer}button:disabled{opacity:.6}`}</style>
  </main>
}
