# Integração MCP

O servidor MCP será hospedado no domínio da aplicação, usando transporte HTTP compatível com MCP Streamable HTTP. Toda chamada exige Bearer token com escopos.

## Ferramentas planejadas

- `create_episode`: envia tema, duração, público, idioma e direção visual. Retorna `job_id` e status.
- `get_job_status`: retorna fase, progresso, erros e timestamps.
- `get_episode_result`: retorna URLs assinadas de visualização e download quando concluído.
- `list_characters`: lista personagens autorizados.
- `get_character`: retorna a ficha e os assets de um personagem.
- `list_skills`: lista skills disponíveis para agentes.
- `cancel_job`: cancela um job ainda não finalizado.

## Segurança dos tokens

- Token aleatório de alta entropia, exibido apenas na criação.
- Banco guarda apenas hash HMAC-SHA256 com segredo do servidor.
- Escopos mínimos, expiração opcional, revogação e trilha de auditoria.
- Nunca colocar token em prompt, log, frontend ou URL.
- Rate limit por token e limite de jobs concorrentes.

## Exemplo de solicitação

```json
{
  "tool": "create_episode",
  "arguments": {
    "topic": "Uma turma de animais aprende a economizar água",
    "target_duration_minutes": 8,
    "target_age": "4–8 anos",
    "language": "pt-BR",
    "visual_style": "Cartoon 2D original"
  }
}
```

A API responde imediatamente com o identificador do job; o cliente consulta o status até obter os dois links assinados. O MCP não espera o vídeo terminar dentro da chamada inicial.
