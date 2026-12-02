# MCP remoto

Servidor MCP Streamable HTTP em /mcp, executado como processo independente (npm run mcp). Configure DATABASE_URL, MCP_HOST, MCP_PORT e MCP_TOKEN_SECRET (mínimo 32 caracteres). Use TLS e rate limiting em produção.

## Criar token
Execute npm run mcp:token -- "Nome do cliente" "create_episode,get_job_status,get_episode_result,list_characters,get_character,list_skills,cancel_job" 30
O último argumento é a validade em dias (opcional). O segredo é gerado com 256 bits, mostrado uma única vez e armazenado como HMAC-SHA256 usando MCP_TOKEN_SECRET. O servidor valida expiração, revogação e permissões. Nunca compartilhe o token em logs ou frontend.

## Ferramentas
- create_episode: cria job e retorna ID.
- get_job_status: estado, progresso, etapa e erro.
- get_episode_result: retorna planejamento; só poderá retornar URL quando o arquivo final existir e for verificado.
- list_characters / get_character: biblioteca persistente.
- list_skills: skills habilitadas.
- cancel_job: cancela produção ativa.

Clientes enviam Authorization: Bearer TOKEN e conectam em https://SEU_HOST/mcp. As permissões são nomes exatos de ferramentas ou *.
