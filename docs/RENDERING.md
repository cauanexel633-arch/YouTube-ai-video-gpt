# Renderização

Renderizações longas rodam no worker, nunca em Vercel Functions. O manifesto futuro contém cenas, assets, rigs, animações, áudio, FPS, resolução, transições e configurações de exportação. Godot renderiza cenas individuais; FFmpeg concatena, mixa, legenda e codifica H.264/AAC. Cada segmento validado é persistido para retomada.

**Estado atual:** renderizador Godot/FFmpeg ainda não implementado. O status planned contém Bíblia e roteiro, não MP4. Não criar URL de vídeo até validar a existência e integridade do objeto final.
