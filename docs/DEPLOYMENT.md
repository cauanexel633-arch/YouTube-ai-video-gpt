# Deploy

## Vercel

1. Importe este repositório como projeto Next.js.
2. Configure as variáveis de ambiente de produção.
3. Faça deploy do dashboard e das APIs.
4. Configure o domínio e HTTPS.

## Neon

1. Crie um projeto PostgreSQL no Neon.
2. Copie a connection string pooled e defina `DATABASE_URL`.
3. Execute `db/schema.sql` no SQL Editor do Neon.
4. Não guarde vídeos no Postgres; use object storage.

## Worker

O worker de renderização deve ser implantado separadamente em uma máquina/serviço que permita FFmpeg e engine 2D, com armazenamento persistente e acesso ao Neon/storage. Defina `WORKER_SHARED_SECRET`. O worker precisa fazer polling/claim com lock, heartbeat, retries e callback autenticado.

## OpenRouter

Crie uma API key e configure `OPENROUTER_API_KEY`; comece com `OPENROUTER_MODEL=openrouter/free`. Modelos gratuitos possuem limites e disponibilidade variáveis. Para produção regular, planeje fallback e controle de cotas.
