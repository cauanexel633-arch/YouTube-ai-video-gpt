# Pipeline integrado

## Serviços e responsabilidades
- **Next.js/Vercel**: dashboard, autenticação/API e coordenação; não renderiza vídeos longos.
- **Neon**: jobs, leases, execuções de agentes, cenas, assets, áudio, timelines, aprovações e logs.
- **Worker Node**: orquestra agentes, gera manifestos, chama ferramentas locais e persiste assets.
- **OpenRouter**: geração de texto estruturado. Não é tratado como provedor de imagem, voz ou vídeo.
- **Piper**: TTS local; configure modelo pt-BR e verifique licença/atribuição do modelo.
- **ComfyUI**: geração opcional de fundos via workflow API local.
- **Rhubarb**: alinhamento opcional de áudio para mouth cues/visemas.
- **Godot 4**: projeto headless para renderização de cenas e exportação de frames.
- **FFmpeg**: composição, áudio, codificação MP4 e thumbnails.
- **S3/R2**: armazenamento de objetos e URLs assinadas.
- **MCP Streamable HTTP**: entrada remota para solicitações e acompanhamento.

## Variáveis adicionais
`PIPER_BIN`, `PIPER_VOICE_MODEL`, `GODOT_BIN`, `FFMPEG_BIN`, `FFPROBE_BIN`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `STORAGE_URL_TTL_SECONDS`, `RENDER_WIDTH`, `RENDER_HEIGHT`, `RENDER_FPS`.

## Fluxo alvo
create_episode -> queued -> research/script/art/character/scene manifests -> human review -> Piper dialogue -> Godot scene frames -> FFmpeg mux/encode -> S3 upload -> verify object -> signed preview/download URLs.

Nenhum link final é criado antes de validar a existência do objeto. Música e SFX devem vir de assets próprios ou licenciados; o pipeline não inventa licenças. A aprovação humana permanece obrigatória antes de qualquer publicação.

## Estado honesto
Esta integração adiciona contratos, persistência e adaptadores executáveis. O renderer Godot inicial é um ponto de entrada headless e ainda precisa receber a implementação visual completa de rigging, lipsync por fonemas e animação por keyframes. O pipeline não deve marcar uma produção como concluída enquanto essas etapas não forem executadas.
