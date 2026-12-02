# YouTube AI Video GPT

Plataforma de produção de desenhos animados infantis 2D com agentes de IA, biblioteca de personagens originais, animação, dublagem em português e renderização MP4.

> Estado: fundação do projeto. O pipeline de produção é assíncrono; o Vercel hospeda a aplicação/API e um worker separado executa renderização pesada com FFmpeg.

## Objetivo

Receber um tema por painel ou MCP, transformar a solicitação em um plano de episódio, produzir roteiro/storyboard/cenas/vozes/animações, renderizar e devolver:
- link temporário de visualização;
- link temporário para baixar o MP4.

## Arquitetura

- **Web/API:** Next.js + TypeScript, implantado no Vercel.
- **Banco:** Neon Postgres; schema e migrations versionados no repositório.
- **IA:** OpenRouter com roteador `openrouter/free` como opção inicial; provedores/modelos configuráveis por tarefa.
- **Agentes:** Diretor, Pesquisador, Roteirista, Produtor, Diretor de Arte/Cor, Designer de Personagens, Animador, Dublagem PT-BR, Lip-sync, Editor/Render e Auditor de Qualidade.
- **Editor 2D:** editor web de cenas e timeline; motor de renderização desacoplado.
- **Render:** FFmpeg + engine 2D (Godot/headless ou renderer compatível) em worker separado.
- **MCP:** endpoint autenticado para que clientes MCP submetam temas, consultem jobs e recuperem links.
- **Storage:** adaptador S3 compatível; arquivos grandes não ficam no filesystem efêmero do Vercel.

## Segurança e qualidade

- Tokens MCP são mostrados uma única vez e armazenados como hash.
- Segredos de provedores ficam apenas no servidor.
- Cada job tem estado, logs e tentativas.
- Um episódio não pode ser publicado automaticamente sem revisão de segurança infantil, originalidade, direitos de imagem/voz/música e aprovação humana.
- Personagens são originais, com ficha de identidade visual e histórico de proveniência; não copiar personagens ou estilos identificáveis de terceiros.

## Desenvolvimento

Veja `docs/ARCHITECTURE.md`, `docs/AGENTS.md`, `docs/MCP.md` e `docs/RENDERING.md`.

### Variáveis essenciais

Copie `.env.example` para `.env.local` e configure `DATABASE_URL`, `OPENROUTER_API_KEY`, `MCP_TOKEN_SECRET` e as credenciais de storage. Não commite segredos.

### Limite importante

Vercel Functions são adequadas para API, coordenação e tarefas curtas. Renderizações longas devem ser executadas por um worker com FFmpeg/Godot em infraestrutura própria ou serviço de jobs; a API apenas cria e acompanha o trabalho.
