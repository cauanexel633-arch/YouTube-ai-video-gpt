"use client";

import { FormEvent, useState } from "react";

const agents = [
  ["🎬", "Diretor criativo", "Transforma o tema em um plano de episódio"],
  ["🔎", "Pesquisador", "Confere fatos, contexto e adequação infantil"],
  ["✍️", "Roteirista", "Cria história, diálogos e storyboard"],
  ["🎨", "Direção de arte e cor", "Define paleta, cenários e continuidade visual"],
  ["🧸", "Designer de personagens", "Cria personagens originais e reutilizáveis"],
  ["🎞️", "Animador 2D", "Planeja poses, movimentos e timing"],
  ["🎙️", "Dublagem PT-BR", "Gera vozes e falas em português brasileiro"],
  ["🫦", "Lip-sync", "Sincroniza boca, fala e expressões"],
  ["🛠️", "Editor e render", "Monta cenas e renderiza com FFmpeg"],
  ["🛡️", "Auditor", "Verifica segurança, originalidade e direitos"]
];

export default function Home() {
  const [topic, setTopic] = useState("");
  const [duration, setDuration] = useState("8");
  const [age, setAge] = useState("4–8 anos");
  const [style, setStyle] = useState("Cartoon 2D original");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, targetDurationMinutes: Number(duration), targetAge: age, visualStyle: style })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível criar o projeto.");
      setMessage(`Solicitação recebida! ID: ${data.jobId}. O estúdio está aguardando a conexão do worker de produção.`);
      setTopic("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Erro inesperado.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand"><div className="brandmark">▶</div><span>YouTube AI <span className="grad">Video GPT</span></span></div>
        <span className="pill">ESTÚDIO 2D · BETA</span>
      </header>
      <section className="hero">
        <div className="eyebrow">Seu estúdio de animação com IA</div>
        <h1>Do tema ao desenho.<br/><span className="grad">Uma equipe inteira de IA.</span></h1>
        <p className="lead">Crie histórias infantis originais, personagens consistentes, animações 2D e episódios dublados em português. O diretor coordena a produção do começo ao MP4 final.</p>
      </section>
      <section className="grid">
        <form className="panel" onSubmit={submit}>
          <h2>🎬 Criar novo episódio</h2>
          <p className="sub">Descreva o tema. O Diretor transforma sua ideia em um plano de produção.</p>
          <label htmlFor="topic">Tema ou ideia do vídeo</label>
          <textarea id="topic" required minLength={8} maxLength={2000} value={topic} onChange={e=>setTopic(e.target.value)} placeholder="Ex.: Uma capivara curiosa aprende por que precisamos cuidar dos rios..." />
          <div className="row">
            <div><label htmlFor="duration">Duração desejada</label><select id="duration" value={duration} onChange={e=>setDuration(e.target.value)}><option value="3">3 minutos</option><option value="5">5 minutos</option><option value="8">8 minutos</option><option value="12">12 minutos</option><option value="20">20 minutos</option><option value="25">25 minutos</option></select></div>
            <div><label htmlFor="age">Público infantil</label><select id="age" value={age} onChange={e=>setAge(e.target.value)}><option>2–4 anos</option><option>4–8 anos</option><option>8–12 anos</option><option>Todas as idades</option></select></div>
          </div>
          <label htmlFor="style">Direção visual</label>
          <select id="style" value={style} onChange={e=>setStyle(e.target.value)}><option>Cartoon 2D original</option><option>Recorte 2D com rig articulado</option><option>Livro ilustrado animado</option><option>Massinha 2D estilizada</option></select>
          <button className="primary" disabled={busy}>{busy ? "Enviando solicitação..." : "✦ Enviar para o Diretor"}</button>
          {message && <div className="status" role="status">{message}</div>}
          <p className="note">A criação ainda depende da configuração do Neon, OpenRouter e worker. Nenhum vídeo será publicado automaticamente sem revisão e aprovação humana.</p>
        </form>
        <aside className="panel">
          <h2>Equipe de produção</h2>
          <p className="sub">Agentes especializados trabalhando em sequência e em paralelo.</p>
          <div className="agent-list">{agents.map(([icon,name,desc])=><div className="agent" key={name}><div className="agent-icon">{icon}</div><div><strong>{name}</strong><small>{desc}</small></div></div>)}</div>
        </aside>
      </section>
      <footer className="footer">YouTube AI Video GPT · Conteúdo original · Revisão humana antes da publicação</footer>
    </main>
  );
}
