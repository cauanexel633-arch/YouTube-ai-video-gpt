# Roadmap de integração

## Integrado no código (ainda sem validação de execução)
- [x] Dashboard Next.js e API assíncrona.
- [x] Neon: produções, filas, leases, logs, agentes, personagens, versões, cenas, timelines, assets, áudio, aprovações e render tasks.
- [x] Pipeline multiagente: pesquisa, roteiro, direção de arte, design de personagens, cenografia, produção, áudio e auditoria.
- [x] Pesquisa preliminar via Wikipedia PT e referências registradas.
- [x] Skills dinâmicas por agente e histórico de revisões.
- [x] Modelos OpenRouter por agente, fallback entre modelos, retries, cache TTL persistente no Neon e limite global de requisições por minuto.
- [x] ComfyUI opcional para fundos; fallback vetorial quando indisponível.
- [x] Biblioteca de personagens com criação, edição e versionamento.
- [x] Editor inicial com canvas, seleção de cena, timeline básica e tracks/keyframes JSON.
- [x] Piper TTS pt-BR com mapeamento de voz por personagem.
- [x] Rhubarb alinhado por fala/personagem; cues persistidos e usados para overlays temporizados de boca no vídeo final.
- [x] Mixagem de diálogo com trilha instrumental original sintetizada, efeitos sonoros simples gerados proceduralmente e normalização FFmpeg para alvo de -16 LUFS.
- [x] Render worker com fila, leases, heartbeat, retomada e cache de cena versionado pelos inputs de renderização.
- [x] FFmpeg H.264/AAC, movimento de câmera, thumbnail e verificação de metadados do MP4.
- [x] S3/R2, assets persistidos e URLs assinadas temporárias.
- [x] Aprovação humana obrigatória após auditoria.
- [x] MCP Streamable HTTP com tokens HMAC, permissões, expiração, quota e revogação.
- [x] Cadastro/login/logout, senha com scrypt, sessão HMAC em cookie HttpOnly e expiração/revogação no banco.
- [x] Isolamento por usuário nas rotas de produções e proteção das páginas/API do estúdio por sessão.\n- [x] Papéis admin/user; primeiro cadastro recebe admin e alterações de provedores/skills são restritas ao admin.\n- [x] Página de configuração OpenRouter e aplicação de modelo/fallback/timeout/retries/cache/RPM pelo worker.\n- [x] Biblioteca de assets com listagem e URLs assinadas por produção/usuário.

## Ainda pendente para o nível de produto pretendido
- [ ] Rigging cut-out completo: pivôs por osso, hierarquia, IK, deformação e animação independente de braços/pernas/rosto.
- [x] Aplicar tracks x/y/rotação por personagem ao MP4 com sprites independentes e interpolação linear/ease-in-out; os tracks movem/rotacionam o personagem inteiro, não ossos individuais.\n- [ ] Rigging por ossos, pivôs, hierarquia, IK e deformação para animar membros independentemente.
- [ ] Refinar lip-sync visual: os overlays atuais são uma integração inicial por visema e posição aproximada, não um sistema facial de estúdio.
- [ ] Editor profissional: camadas selecionáveis, manipuladores, bones/IK, keyframe editor visual e preview sincronizado. O editor atual permite editar tracks/keyframes JSON; a timeline ainda não é um editor visual completo.
- [x] Upload de música/SFX por cena, confirmação de direitos, metadados de licença, cue de início, duração e ganho por faixa; os arquivos enviados entram na mixagem do MP4 junto com voz e trilha procedural.
- [ ] Consolidar o renderer Sharp/FFmpeg ou implementar o renderer Godot por cena; o projeto Godot atual ainda é scaffold, não o caminho de renderização ativo.
- [ ] Cache persistente e rate limiting global entre processos; o cache de IA atual é em memória por processo.
- [x] Tela de configuração de provedores e inventário de assets com URLs assinadas.\n- [ ] Gestão avançada de assets: substituir/remover arquivos, previews de áudio e validação automática de licenças.
- [ ] Isolamento por usuário para biblioteca de personagens e recursos compartilhados, além do isolamento já aplicado às produções.
- [ ] Revisar e proteger operações administrativas de MCP e gestão de skills para implantação pública.

## Testes
A CI permanece manual (workflow_dispatch). Não executar typecheck, build, migrações de teste ou render de validação até concluir a etapa de integrações. Depois executar: migrações em banco descartável, typecheck, build, autenticação e isolamento, fallback/cache, MCP, ambos os workers, render MP4 real, ffprobe, áudio/lip-sync e fluxo de aprovação ponta a ponta.