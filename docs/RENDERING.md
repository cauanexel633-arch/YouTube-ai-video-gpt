# Renderização

Renderizações longas rodam em `npm run render-worker`, nunca em Vercel Functions. A fila `render_tasks` usa leases e tentativas. O worker verifica aprovação humana antes de iniciar.

## Pipeline atual
- Cria composição vetorial 1920x1080 com elenco, cenário, título e ação da cena.
- Rasteriza cada cena com Sharp.
- Gera falas pt-BR com Piper usando `PIPER_VOICE_MODEL`.
- Cria movimento de câmera por zoompan com FFmpeg.
- Concatena cenas e codifica H.264/AAC em MP4.
- Valida arquivo com ffprobe, envia para S3/R2 e registra asset.
- URLs assinadas são emitidas sob demanda, depois de verificar o objeto.

## Requisitos
FFmpeg/ffprobe, Piper e modelo de voz pt-BR, Neon, S3 compatível. O modelo de voz deve ser obtido e utilizado conforme sua licença. Música e efeitos de terceiros não são adicionados sem asset licenciado.

## Limitações conhecidas
Esta é uma primeira renderização de animatic 2D, com ilustrações vetoriais simplificadas e movimento de câmera. Não oferece ainda rigging de personagem completo, IK, animação de membros por keyframes, lip-sync por fonemas/visemas ou editor de timeline completo. O projeto Godot incluído é a base para expandir o renderer por cenas. Não marcar esses recursos como implementados.
