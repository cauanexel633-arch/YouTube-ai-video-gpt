# Roadmap de integração

## Integrado no código (aguardando validação de execução)
- [x] Dashboard Next.js e API assíncrona.
- [x] Neon: produções, filas, leases, logs, agentes, personagens, versões, cenas, timelines, assets, áudio, aprovações e render tasks.
- [x] Pipeline multiagente, pesquisa preliminar, Bíblia/roteiro, direção de arte, design de personagens, cenografia e auditoria.
- [x] Skills dinâmicas por agente e histórico de revisões preservado em alterações.
- [x] OpenRouter por agente, fallback, retries, cache TTL persistente e rate limit global.
- [x] ComfyUI opcional para fundos; fallback vetorial.
- [x] Biblioteca de personagens privada por proprietário, com criação, edição, exclusão e versionamento.
- [x] Rig cut-out hierárquico com pivôs para torso/cabeça/membros, rotação por osso e IK 2D de duas articulações para mãos.
- [x] Tracks faciais de piscar, direção dos olhos, sobrancelhas e abertura da boca, com preview no editor e renderização no worker.
- [x] Rasterização otimizada de poses ósseas e composição dos sprites no FFmpeg.
- [x] Rhubarb por fala/personagem; visemas convertidos em sprites transparentes e overlays temporizados na boca.
- [x] Editor visual inicial: seleção de camadas, arrastar personagens, tracks de raiz/osso/IK, criação/edição/exclusão de keyframes, interpolação e preview.
- [x] Timeline por cena com faixas de áudio, prévia assinada e sincronização do playhead.
- [x] Piper TTS pt-BR com mapeamento de voz por personagem.
- [x] Mixagem de diálogo, música procedural, FX e música/SFX enviados por cena; loudness normalizado.
- [x] Upload, substituição, preview e remoção de assets do proprietário, com URLs assinadas temporárias.
- [x] Metadados de licenças e declaração de direitos para áudio enviado.
- [x] Render worker com fila, leases, heartbeat, retomada e cache versionado pelos inputs do rig e da animação.
- [x] FFmpeg H.264/AAC, movimento de câmera, thumbnail e validação por ffprobe.
- [x] S3/R2, assets persistidos e URLs assinadas.
- [x] Aprovação ou rejeição humana autenticada pelo proprietário, com identidade do revisor e notas registradas após auditoria.
- [x] MCP Streamable HTTP com tokens HMAC, permissões, expiração, quota, revogação e sessão vinculada ao proprietário.
- [x] Cadastro/login/logout, senha scrypt, sessão HMAC HttpOnly e expiração/revogação no banco.
- [x] Isolamento por conta de produções, personagens e operações MCP.
- [x] Papéis admin/user; primeiro cadastro recebe admin; gestão de provedores, skills e tokens MCP restrita ao admin.
- [x] Página de configuração OpenRouter, inventário de assets e gestão de mídia.

## Limites ainda conhecidos (não confundir com integrações ausentes)
- [ ] Skinning/deformação de malha, dedos e dinâmica física: o rig atual é cut-out rígido.
- [ ] Animação facial avançada, expressões detalhadas e sincronização fonética refinada além dos visemas Rhubarb.
- [ ] Editor de composição avançado com deformação, máscaras, rotoscopia, desenho quadro a quadro e preview pixel-perfect do render final.
- [ ] Verificação automática jurídica de licenças: o sistema registra licença e declaração de direitos, mas não pode provar titularidade do arquivo.
- [ ] Validação de execução de todas as integrações em ambiente real.

## Testes
A CI permanece manual (`workflow_dispatch`). Não executar typecheck, build, migrações de teste ou render de validação antes de terminar a etapa de integrações. Próxima etapa: aplicar migrations em banco descartável, typecheck, build, autenticação/isolamento, cache/fallback, MCP, workers, render MP4 real, ffprobe, áudio/lip-sync e aprovação ponta a ponta.
