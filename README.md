# YouTube AI Video GPT

Fundação de um estúdio de animação infantil 2D com dashboard, API assíncrona, Neon PostgreSQL, agente Diretor via OpenRouter, worker independente e servidor MCP remoto.

**Estado real desta entrega:** a fundação cria jobs e produz Bíblia/roteiro estruturados. Ainda não gera animação final, TTS/lip-sync ou MP4. Não serão apresentados links falsos. Consulte docs/ROADMAP.md.

## Stack
- Next.js + TypeScript (dashboard/API)
- Neon PostgreSQL (dados, filas e logs)
- OpenRouter (modelo configurável)
- Worker Node independente (fora da Vercel)
- MCP Streamable HTTP
- Godot 4 + FFmpeg previstos para o motor de renderização

## Instalação
1. Copie .env.example para .env.local.
2. Configure DATABASE_URL, OPENROUTER_API_KEY e MCP_TOKEN_SECRET.
3. Aplique db/migrations/0001_init.sql no Neon.
4. Execute npm install e npm run dev.
5. Em outro processo execute npm run worker.
6. Para MCP remoto, execute npm run mcp.

## Scripts
- dev, build, start, typecheck, worker, mcp

A Vercel hospeda dashboard/API. Jobs longos são executados pelo worker em infraestrutura separada. Arquivos grandes ficam em storage S3 compatível (adaptador ainda pendente). Publicação no YouTube exige aprovação humana.
