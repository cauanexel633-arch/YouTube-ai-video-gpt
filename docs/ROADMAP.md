# Roadmap de integração

## Integrado no código (ainda sem validação de execução)
- [x] Dashboard Next.js e API assíncrona.
- [x] Neon: produções, filas, leases, logs, agents, personagens, versões, cenas, timelines, assets, áudio, aprovações e render tasks.
- [x] Worker multiagente com Pesquisador, Diretor/Roteirista, Diretor de Arte, Designer de Personagens, Cenógrafo/Animador, Produtor, Diretor de Áudio e Auditor.
- [x] Pesquisa preliminar via Wikipedia PT e referências armazenadas no resultado.
- [x] Skills dinâmicas carregadas do Neon por agente, com ativação e histórico de revisões.
- [x] Seleção independente de modelos OpenRouter por agente.
- [x] ComfyUI como adaptador opcional de geração de fundos.
- [x] Biblioteca persistente de personagens, criação, edição e versões.
- [x] Editor de cenas com canvas, timeline básica e tracks/keyframes JSON editáveis.
- [x] Piper TTS pt-BR e mapeamento de modelos por personagem.
- [x] Rhubarb opcional para alinhamento de mouth cues/visemas.
- [x] Render worker independente, fila com lease/heartbeat, assets de cena persistidos e retomada por cache.
- [x] FFmpeg para composição, movimento de câmera, MP4 H.264/AAC e thumbnail.
- [x] S3/R2, verificação de objetos e URLs assinadas temporárias.
- [x] Aprovação humana obrigatória e bloqueio quando a auditoria aponta falha.
- [x] MCP Streamable HTTP, token HMAC, permissões, expiração, listagem e revogação.
- [x] Páginas do dashboard para personagens, skills e MCP.

## Integrações ainda necessárias antes da bateria de testes
- [ ] Rigging efetivo no renderer: bones, pivôs, hierarquia, IK e deformação.
- [ ] Aplicar keyframes de personagem e visemas ao vídeo final (atualmente os keyframes são editáveis/armazenados e o Rhubarb gera cues, mas não animam a boca no MP4).
- [ ] Editor visual completo: camadas selecionáveis, manipuladores, bones, IK, áudio e preview sincronizado.
- [ ] Mistura real de música/SFX licenciados e controle de loudness.
- [ ] Godot renderer completo por cena ou consolidação documentada do renderer Sharp/FFmpeg.
- [ ] Fallbacks robustos de provedores, cache de IA e rate limits.
- [ ] Autenticação de usuários e isolamento multiusuário antes de abrir o dashboard publicamente.
- [ ] Interface de configuração de provedores e gestão completa de assets.

## Testes (adiados conforme a estratégia do projeto)
A workflow CI está configurada para execução manual (workflow_dispatch). Não executar a bateria de testes até terminar as integrações pendentes. Depois executar typecheck, build, migrations em banco descartável, teste MCP, teste dos dois workers, render MP4 real, ffprobe, URLs assinadas e auditoria humana ponta a ponta.
