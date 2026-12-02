# Renderização

A renderização longa é executada por `npm run render-worker`, fora de Vercel Functions. A fila `render_tasks` usa leases, heartbeat, tentativas e retomada. O worker verifica a aprovação humana antes de iniciar.

## Renderer ativo: Sharp + FFmpeg

A decisão atual é consolidar Sharp/FFmpeg como renderer de produção para a primeira versão. O diretório `godot/` permanece como scaffold experimental e não é necessário para executar o pipeline atual.

## Pipeline por cena

1. Seleciona o elenco e os tracks de animação da cena.
2. Gera um background com ComfyUI quando configurado; usa SVG vetorial como fallback.
3. Rasteriza o background com Sharp.
4. Gera sprites PNG independentes para cada personagem presente na cena.
5. Lê tracks x/y/rotação e aplica interpolação linear ou ease-in-out com expressões do FFmpeg.
6. Gera fala pt-BR com Piper, respeitando o mapeamento de voz por personagem.
7. Executa Rhubarb por fala, desloca os cues pela duração de cada diálogo e aplica overlays de boca temporizados ao vídeo.
8. Mistura diálogo, trilha instrumental original sintetizada, efeitos simples e arquivos de música/SFX enviados para a cena.
9. Aplica normalização de loudness e codifica o clipe em H.264/AAC.
10. Concatena os clipes, valida duração/resolução/codecs com ffprobe, cria thumbnail e envia os resultados para S3/R2.

## Áudio e licenças

Os uploads de áudio exigem que o usuário confirme possuir direitos de uso. Para arquivos licenciados, são guardados nome e URL da licença. O mixer respeita cue de início, duração e ganho por faixa. A confirmação é uma declaração do usuário, não uma verificação jurídica automática da licença.

## Requisitos

FFmpeg/ffprobe, Piper e modelo de voz pt-BR, Neon e storage S3 compatível. ComfyUI e Rhubarb são opcionais. O worker de renderização precisa ter acesso às variáveis de ambiente e aos arquivos/modelos locais configurados.

## Limitações conhecidas

Os personagens são sprites vetoriais simplificados. Tracks x/y/rotação movimentam o sprite inteiro; ainda faltam bones, pivôs, IK, deformação e animação independente de braços/pernas. O lip-sync aplica overlays geométricos aproximados a partir dos visemas, não animação facial detalhada. O editor atual persiste tracks/keyframes JSON e oferece preview básico, mas ainda não é um editor profissional de camadas/timeline. A saída é um animatic 2D melhorado, não uma animação de estúdio completa.
