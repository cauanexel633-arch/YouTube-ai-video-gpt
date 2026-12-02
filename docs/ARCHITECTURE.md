# Arquitetura

## Fluxo principal

1. Cliente usa o dashboard ou chama o servidor MCP com um token.
2. API valida entrada, autentica, aplica limites e grava `production_jobs` no Neon.
3. Orquestrador entrega a solicitação ao Diretor.
4. Diretor cria o brief do episódio e delega subtarefas aos agentes.
5. Pipeline cria roteiro, storyboard, guia visual, personagens, cenas, animações e áudio.
6. Worker monta os assets, renderiza cada cena e concatena o episódio com FFmpeg.
7. Auditor verifica segurança infantil, originalidade, direitos e integridade do arquivo.
8. Storage guarda o MP4; API grava URLs temporárias assinadas de preview e download.
9. Cliente consulta o job e recebe os dois links quando o status for `completed`.

## Serviços

- Next.js App Router: dashboard, API HTTP, autenticação e MCP transport.
- Neon: estado durável, filas lógicas, personagens, skills, revisões e metadados.
- OpenRouter: inferência textual e seleção de modelo por agente.
- Worker: consumidor de jobs, execução do motor 2D, Piper/alternativa TTS e FFmpeg.
- S3 compatível: assets, áudio, frames, previews e MP4 final.

## Regra operacional

A API não deve executar renderização longa dentro da request. O worker consulta jobs elegíveis com lock transacional, renova heartbeat, grava progresso e usa idempotência por etapa. Falhas transitórias têm retry com backoff; falhas permanentes vão para dead-letter/status failed.
