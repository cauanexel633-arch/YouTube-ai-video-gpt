# YouTube AI Video GPT

Estúdio modular de produção de desenhos infantis 2D. O dashboard/API coordenam solicitações; workers persistentes fazem planejamento e renderização fora da Vercel.

## Arquitetura integrada
- Next.js + TypeScript: dashboard, API, consulta de jobs, aprovação e links temporários.
- Neon PostgreSQL: produções, agentes, skills, personagens, versões, cenas, timelines, assets, aprovações e filas.
- OpenRouter: agentes de texto com saída JSON validada.
- Worker multiagente: pesquisa preliminar, Bíblia/roteiro, direção de arte, design de personagens, cenografia e auditoria.
- Piper: síntese local de fala em pt-BR a partir de modelo configurado; Rhubarb opcional para alinhamento de visemas.
- Godot 4: scaffold experimental; o renderer ativo de produção é Sharp + FFmpeg.
- ComfyUI opcional + Sharp + FFmpeg: fundos ilustrados, composição vetorial 2D, movimento de câmera, áudio e codificação MP4.
- S3 compatível/Cloudflare R2: arquivos e URLs assinadas.
- MCP Streamable HTTP: solicitações remotas autenticadas por tokens com escopos.

## Instalação
1. Copie `.env.example` para `.env.local` e configure `DATABASE_URL`, `AUTH_SECRET` (32+ caracteres), `OPENROUTER_API_KEY`, `APPROVAL_SECRET`, Piper e S3/R2. A primeira conta cadastrada recebe o papel de administrador.
2. Execute `npm install`.
3. Aplique no Neon, nesta ordem, todas as migrações `db/migrations/0001_init.sql` até `db/migrations/0009_user_roles.sql`.
4. Execute `npm run dev` para o dashboard.
5. Em outro processo execute `npm run worker` para o pipeline multiagente.
6. Em um worker de renderização com FFmpeg, Piper e acesso S3 execute `npm run render-worker`.
7. Para MCP remoto execute `npm run mcp`; crie um token com `npm run mcp:token -- "Nome" "create_episode,get_job_status,get_episode_result,list_characters,get_character,list_skills,cancel_job" 30`.

## Recursos do dashboard\n- `/login`: cadastro e autenticação.\n- `/settings/providers`: modelos, fallback, timeout, retries, cache e limite RPM (administrador).\n- `/assets`: biblioteca de arquivos gerados.\n- `/assets/audio`: upload de música/SFX por cena, com confirmação de direitos e metadados de licença.\n\n## Scripts
- `dev`, `build`, `start`, `typecheck`
- `worker`: pré-produção multiagente
- `render-worker`: renderização MP4 após aprovação humana
- `mcp`: servidor MCP remoto
- `mcp:token`: gera token mostrado uma única vez e persiste apenas HMAC

## Aprovação e entrega
A produção passa por revisão humana obrigatória. Configure `APPROVAL_SECRET` e envie `POST /api/jobs/{id}/approve` com `Authorization: Bearer <segredo>`. O render worker então processa a fila. O dashboard e MCP só retornam URLs assinadas quando o MP4 existe no storage e o registro final foi persistido.

## Estado honesto do renderizador
A versão atual produz um **animatic 2D funcional**: composição vetorial simplificada, sprites independentes por personagem, keyframes de posição/rotação, overlays iniciais de lip-sync, diálogos Piper e mixagem procedural ou por cena de música/SFX com metadados de licença. Ainda não equivale a animação de estúdio: faltam rigging com bones/IK e deformação de membros, keyframes por osso e editor profissional com timeline visual completa. O lip-sync atual é aproximado e não deve ser confundido com animação facial avançada.

## Operação
A Vercel não executa renderização longa. Use processos/containers independentes para os dois workers. Configure CPU, memória, FFmpeg, Piper e modelo pt-BR adequados. Não coloque chaves no frontend. Faça backup do Neon antes de aplicar migrations em produção.
