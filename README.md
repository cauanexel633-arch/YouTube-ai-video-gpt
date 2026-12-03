# YouTube AI Video GPT

Estúdio modular para produzir desenhos infantis 2D originais. O dashboard/API coordenam solicitações; workers persistentes fazem planejamento, animação e renderização fora da Vercel.

## Arquitetura
- Next.js + TypeScript: dashboard, API, autenticação, editor visual, aprovação e links temporários.
- Neon PostgreSQL: produções, agentes, skills e revisões, personagens privados e versões, cenas, timelines, assets, áudio, aprovações e filas.
- NVIDIA NIM (Nemotron 3.5 Lightning 30B-A3B): provedor primário para agentes de texto via API OpenAI-compatible; OpenRouter permanece como fallback automático. Ambos usam cache persistente e rate limit compartilhado por provedor.
- Worker multiagente: pesquisa preliminar, Bíblia/roteiro, direção de arte, design de personagens, cenografia e auditoria.
- Piper: síntese local de fala pt-BR; Rhubarb opcional para alinhamento de visemas.
- Sharp + FFmpeg: sprites cut-out articulados, keyframes de ossos, IK 2D, composição, áudio e MP4 H.264/AAC.
- ComfyUI opcional para fundos; fallback vetorial.
- S3 compatível/Cloudflare R2: arquivos, previews e URLs assinadas.
- MCP Streamable HTTP: tokens HMAC com escopos, quota e isolamento por proprietário.

## Instalação
1. Copie `.env.example` para `.env.local` e configure `DATABASE_URL`, `AUTH_SECRET` (32+ caracteres), `NVIDIA_API_KEY` (primário), `OPENROUTER_API_KEY` (fallback), Piper, FFmpeg e S3/R2. Gere a chave NVIDIA em https://build.nvidia.com/settings. O endpoint hospedado usa `https://integrate.api.nvidia.com/v1` e o modelo padrão `nvidia/nemotron-3.5-lightning-30b-a3b`; as chaves devem existir somente como variáveis secretas no ambiente do servidor/worker.
2. Execute `npm install`.
3. Aplique no Neon, nesta ordem, todas as migrações `db/migrations/0001_init.sql` até `db/migrations/0011_mcp_token_ownership.sql`.
4. Execute `npm run dev` para o dashboard.
5. Em outro processo execute `npm run worker` para o pipeline multiagente.
6. Em um worker com FFmpeg, Piper e acesso S3/R2 execute `npm run render-worker`.
7. Para MCP remoto execute `npm run mcp`. Para gerar um token pela CLI, configure `MCP_OWNER_USER_ID` com o UUID da conta proprietária e execute `npm run mcp:token -- "Nome" "create_episode,get_job_status,get_episode_result,list_characters,get_character,list_skills,cancel_job" 30`. Administradores também podem gerir tokens no dashboard.

## Recursos
- `/login`: cadastro e autenticação; a primeira conta recebe papel de administrador.
- `/settings/providers`: modelos, fallback, timeout, retries, cache e limite RPM (administrador).
- `/characters`: biblioteca privada, edição e versionamento de personagens.
- `/skills`: criação, edição, ativação e revisão de instruções dos agentes (administrador).
- `/editor/{productionId}`: canvas interativo, camadas, keyframes, bones, IK, áudio e preview.
- `/assets`: biblioteca com previews, substituição de áudio e remoção de arquivos.
- `/assets/audio`: upload de música/SFX por cena, com declaração de direitos e metadados de licença.
- `/mcp`: gestão administrativa de tokens de acesso.

## Produção e aprovação
O proprietário autenticado da produção pode aprovar ou rejeitar a revisão depois da auditoria automática; o revisor e as notas são registrados. A aprovação cria uma tarefa na fila de renderização. O render worker só processa produções aprovadas. O dashboard e o MCP só retornam URLs assinadas para arquivos existentes e não removidos.

## Estado honesto do renderer
O renderer agora cria personagens cut-out vetoriais com hierarquia de torso, cabeça, braços, antebraços, coxas e pernas; aceita keyframes por osso, IK de duas articulações para as mãos e tracks faciais para piscar, olhar, sobrancelhas e abertura da boca. A animação de ossos é rasterizada em sequência de poses e codificada pelo FFmpeg; poses sem movimento ósseo são rasterizadas uma única vez para economizar recursos. O lip-sync gera overlays transparentes por visema a partir dos cues do Rhubarb. O editor permite selecionar camadas, arrastar personagens, adicionar keyframes de ossos/IK e visualizar faixas de áudio com prévia sincronizada.

Ainda há limites: o rig é cut-out 2D com articulações rígidas, não skinning/deformação de malha; os sprites faciais e visemas são estilizados e sua posição é aproximada; o preview do editor é uma prévia vetorial simplificada, não uma reprodução pixel a pixel do render final. Licenças de áudio são registradas com declaração do usuário, não verificadas automaticamente.

## Operação
A Vercel não executa renderizações longas. Use processos/containers independentes para os workers de pré-produção, renderização e MCP. Configure CPU, memória, FFmpeg, Piper e modelo pt-BR adequados. Não coloque chaves no frontend. Faça backup do Neon antes de aplicar migrações em produção.
