# YouTube AI Video GPT

Estúdio modular de produção de desenhos infantis 2D. O dashboard/API coordenam solicitações; workers persistentes fazem planejamento e renderização fora da Vercel.

## Arquitetura integrada
- Next.js + TypeScript: dashboard, API, consulta de jobs, aprovação e links temporários.
- Neon PostgreSQL: produções, agentes, skills, personagens, versões, cenas, timelines, assets, aprovações e filas.
- OpenRouter: agentes de texto com saída JSON validada.
- Worker multiagente: pesquisa preliminar, Bíblia/roteiro, direção de arte, design de personagens, cenografia e auditoria.
- Piper: síntese local de fala em pt-BR a partir de modelo configurado; Rhubarb opcional para alinhamento de visemas.
- Godot 4: projeto-base headless para pipeline de cenas.
- ComfyUI opcional + Sharp + FFmpeg: fundos ilustrados, composição vetorial 2D, movimento de câmera, áudio e codificação MP4.
- S3 compatível/Cloudflare R2: arquivos e URLs assinadas.
- MCP Streamable HTTP: solicitações remotas autenticadas por tokens com escopos.

## Instalação
1. Copie `.env.example` para `.env.local` e configure os segredos.
2. Execute `npm install`.
3. Aplique na ordem `db/migrations/0001_init.sql`, `0002_production_pipeline.sql`, `0003_render_queue.sql` e `0004_skill_history.sql` e `0005_audio_production_skills.sql` e `0006_mcp_usage_limits.sql\n7. `db/migrations/0007_auth_and_audio_mix.sql`` no Neon.
4. Execute `npm run dev` para o dashboard.
5. Em outro processo execute `npm run worker` para o pipeline multiagente.
6. Em um worker de renderização com FFmpeg, Piper e acesso S3 execute `npm run render-worker`.
7. Para MCP remoto execute `npm run mcp`; crie um token com `npm run mcp:token -- "Nome" "create_episode,get_job_status,get_episode_result,list_characters,get_character,list_skills,cancel_job" 30`.

## Scripts
- `dev`, `build`, `start`, `typecheck`
- `worker`: pré-produção multiagente
- `render-worker`: renderização MP4 após aprovação humana
- `mcp`: servidor MCP remoto
- `mcp:token`: gera token mostrado uma única vez e persiste apenas HMAC

## Aprovação e entrega
A produção passa por revisão humana obrigatória. Configure `APPROVAL_SECRET` e envie `POST /api/jobs/{id}/approve` com `Authorization: Bearer <segredo>`. O render worker então processa a fila. O dashboard e MCP só retornam URLs assinadas quando o MP4 existe no storage e o registro final foi persistido.

## Estado honesto do renderizador
A versão atual produz um **animatic 2D funcional**: composição vetorial original simplificada, elenco por cena, movimento de câmera, diálogos via Piper e codificação MP4. Ainda não equivale a animação de estúdio com rigging avançado, IK, keyframes corporais completos, sincronização fonema-visema ou editor profissional com timeline. Esses módulos permanecem no roadmap e não são simulados como concluídos.

## Operação
A Vercel não executa renderização longa. Use processos/containers independentes para os dois workers. Configure CPU, memória, FFmpeg, Piper e modelo pt-BR adequados. Não coloque chaves no frontend. Faça backup do Neon antes de aplicar migrations em produção.
