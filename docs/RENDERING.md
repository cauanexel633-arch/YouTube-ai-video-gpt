# Editor 2D e renderização

## Pipeline alvo

- Editor de personagens com camadas, rig articulado, bones, pivôs, IK e biblioteca.
- Editor de cenas com canvas 2D, fundos, props, personagens, câmera e timeline.
- Tracks para posição, rotação, escala, opacidade, expressões, boca e áudio.
- Export de cada cena em sequência de frames ou vídeo intermediário.
- FFmpeg para composição, concatenação, mixagem, normalização de áudio, legendas e MP4 H.264/AAC.
- Preview de baixa resolução e render final em 1080p.

## Contrato de render

Worker recebe um manifesto versionado com cenas, FPS, resolução, assets, animações, áudio, duração e preset. Produz MP4, thumbnail, waveform/metadata, checksum e log técnico.

## Links

Links de preview e download devem ser URLs assinadas com validade curta, não caminhos locais. O arquivo final fica em object storage. O preview pode usar MP4 com suporte a range requests.

## Observação

FFmpeg não cria a animação: ele compõe e codifica os frames, áudio e efeitos. O editor/engine 2D gera os frames animados. Para renderizações longas, use worker separado do Vercel.
