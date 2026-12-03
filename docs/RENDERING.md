# Renderização

A renderização longa é executada por `npm run render-worker`, fora de Vercel Functions. A fila `render_tasks` usa leases, heartbeat, tentativas e retomada. O worker verifica aprovação humana antes de iniciar.

## Renderer ativo: Sharp + FFmpeg

Sharp rasteriza os fundos SVG/ComfyUI, os sprites articulados e os visemas. FFmpeg faz movimento de câmera, composição, áudio e codificação. Godot permanece scaffold experimental.

## Pipeline por cena
1. Carrega elenco, identidade visual, rig salvo e tracks de animação.
2. Gera background com ComfyUI quando configurado; usa SVG vetorial como fallback.
3. Gera fala pt-BR com Piper, respeitando o mapa de voz por personagem.
4. Executa Rhubarb por fala, desloca cues pela duração de cada diálogo e produz visemas temporizados.
5. Constrói cada personagem como rig cut-out hierárquico: torso, cabeça, braços, antebraços, coxas e pernas. Tracks de rotação por osso animam pivôs; mãos aceitam IK de duas articulações; tracks faciais controlam piscar, olhar, sobrancelhas e abertura da boca.
6. Quando há keyframes ósseos, rasteriza poses a até 12 FPS para reduzir custo; quando não há, gera um único sprite. FFmpeg compõe os sprites e mantém a saída em 30 FPS.
7. Integra a forma de cada visema Rhubarb diretamente no sprite facial de cada frame da sequência articulada, respeitando o tempo de cada cue.
8. Mistura diálogo, música procedural, efeitos e faixas de música/SFX enviadas por cena, respeitando início, duração e ganho.
9. Normaliza loudness, codifica clipes H.264/AAC, concatena, valida duração/resolução/codecs com ffprobe, cria thumbnail e envia para S3/R2.

## Áudio e licenças
Uploads aceitam MP3, WAV, OGG e AAC até 25 MB. O usuário confirma possuir os direitos de uso; para material licenciado, são guardados nome e URL da licença. O mixer respeita cue de início, duração e ganho. A declaração não equivale a verificação jurídica automática.

## Requisitos
FFmpeg/ffprobe, Piper e modelo de voz pt-BR, Neon e storage S3 compatível. ComfyUI e Rhubarb são opcionais. Sem Rhubarb, a fala continua com animação facial neutra. O worker de renderização precisa ter acesso às variáveis e aos arquivos/modelos locais.

## Limitações conhecidas
O rig é cut-out com segmentos rígidos; não há skinning/deformação de malha, dedos articulados, dinâmica física ou curvas de deformação. O lip-sync usa visemas discretos e posicionamento aproximado, não captura facial avançada. O preview do editor é vetorial e não substitui a renderização final.
