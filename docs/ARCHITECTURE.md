# Arquitetura

Next.js/Vercel recebe solicitações e consulta jobs. Neon PostgreSQL armazena metadados, fila, leases e logs. Worker persistente separado executa agentes e nunca depende de duração de uma Serverless Function. OpenRouter é acessado exclusivamente no servidor. MCP Streamable HTTP permite integração de agentes externos.

Fluxo atual: criar job queued → worker adquire lease → Diretor gera Bíblia JSON via OpenRouter → Zod valida → cenas e resultado são persistidos → status planned. Planned significa somente planejamento concluído.

Fluxo futuro: pesquisa com fontes → assets → rig/anim → TTS PT-BR → fonemas/visemas → render Godot por cena → mixagem FFmpeg → QA → aprovação humana → URLs assinadas S3/R2.
