# Integração MCP

Endpoint: `https://SEU-DOMINIO/api/mcp` (MCP Streamable HTTP stateless).

## Ferramentas implementadas

- `create_episode`: envia tema, duração, público, idioma e direção visual; retorna `job_id`.
- `get_job_status`: retorna fase, progresso, erros e timestamps.
- `get_episode_result`: retorna URLs de visualização e download quando concluído.

## Gerenciar tokens

Configure `MCP_ADMIN_SECRET`, `MCP_TOKEN_SECRET` e `DATABASE_URL`. Crie um token com chamada administrativa:

```bash
curl -X POST https://SEU-DOMINIO/api/admin/mcp-tokens \
  -H "content-type: application/json" \
  -H "x-admin-secret: $MCP_ADMIN_SECRET" \
  -d '{"name":"Meu agente externo","scopes":["jobs:create","jobs:read"],"expiresInDays":90}'
```

O token retornado começa com `ytvg_`; ele é mostrado apenas uma vez. Configure o cliente MCP para enviar `Authorization: Bearer SEU_TOKEN`. Nunca compartilhe o segredo administrativo com agentes.

Para revogar: `POST /api/admin/mcp-tokens/revoke` com o mesmo header e JSON `{"tokenId":"UUID" }`.

## Conectar cliente

Configure o servidor remoto com URL `https://SEU-DOMINIO/api/mcp` e header HTTP `Authorization: Bearer SEU_TOKEN`. Clientes stdio-only podem usar `mcp-remote` como ponte para o endpoint Streamable HTTP.

## Segurança

- Token aleatório de alta entropia; banco guarda apenas HMAC-SHA256.
- Tokens do endpoint MCP exigem os escopos `jobs:create` e `jobs:read`.
- Expiração, revogação e trilha de auditoria.
- Segredos ficam apenas no servidor.
- Rate limit por token deve ser ativado antes de abrir o endpoint publicamente.
- O cliente recebe imediatamente o ID do job e consulta o resultado depois; o MCP não mantém a chamada aberta durante a renderização.

## Referência

O endpoint usa `mcp-handler` com o MCP TypeScript SDK v2 e transporte Streamable HTTP stateless.
