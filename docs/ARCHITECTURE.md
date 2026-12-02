# Arquitetura

Next.js/Vercel oferece dashboard e APIs curtas. Neon armazena dados duráveis e filas. Workers independentes executam o pipeline fora da Vercel. OpenRouter é gateway apenas para agentes de texto; Piper executa TTS local; Sharp gera composição raster a partir de vetores; FFmpeg codifica vídeo/áudio; S3/R2 guarda os arquivos. MCP Streamable HTTP é uma interface remota autenticada.

## Pipeline conectado
1. `create_episode` ou dashboard cria uma produção `queued`.
2. Worker adquire lease com `FOR UPDATE SKIP LOCKED`.
3. Agente Pesquisador prepara pontos a verificar; Diretor e Roteirista criam Bíblia e cenas.
4. Diretor de Arte, Designer de Personagens, Cenógrafo e Auditor trabalham em paralelo.
5. Worker persiste personagens, versões, localizações, cenas, timeline, execuções e relatório.
6. Estado passa para `quality_review`; aprovação humana é obrigatória.
7. Endpoint protegido cria tarefa em `render_tasks`.
8. Render worker gera cenas 2D, voz Piper, segmentos FFmpeg e MP4.
9. MP4 é enviado ao storage; metadados e asset são persistidos.
10. API/MCP verificam o objeto e geram URLs assinadas temporárias.

## Limites e extensões
O renderer atual é um animatic 2D com formas vetoriais e movimento de câmera, não um sistema completo de rigging. Godot 4 tem projeto-base headless, mas o caminho de composição atual usa Sharp/FFmpeg. A próxima integração visual adicionará skeletons, IK, keyframes, mouth visemes e edição de timeline. A etapa de pesquisa não finge navegação externa: fatos educativos permanecem sujeitos a checagem de fontes antes da aprovação.
