# Arquitetura

Next.js/Vercel oferece dashboard e APIs curtas. Neon armazena dados duráveis, sessões, produções, filas e metadados. Workers independentes executam planejamento e renderização fora da Vercel. OpenRouter é gateway para agentes de texto; Piper executa TTS local; Sharp rasteriza vetores e poses; FFmpeg compõe vídeo/áudio; S3/R2 guarda arquivos. MCP Streamable HTTP fornece uma interface remota autenticada e vinculada ao proprietário do token.

## Pipeline
1. Dashboard ou MCP cria produção com `owner_id`.
2. Worker adquire lease com `FOR UPDATE SKIP LOCKED`.
3. Pesquisador, Diretor e Roteirista criam Bíblia, roteiro e cenas.
4. Direção de Arte, Designer de Personagens, Cenógrafo e Auditor trabalham em conjunto.
5. Worker persiste personagens no escopo do proprietário, versões, localizações, cenas, timeline, execuções e relatório.
6. Produção aguarda aprovação humana do proprietário autenticado.
7. A aprovação cria uma tarefa em `render_tasks`.
8. Render worker gera fundos, rigs cut-out, visemas, vozes, faixas de áudio e clipes.
9. FFmpeg concatena e valida o MP4; S3/R2 recebe vídeo, thumbnail, cenas e áudio.
10. Dashboard/MCP verificam o objeto e emitem URLs assinadas.

## Isolamento
Produções, personagens e tokens MCP pertencem a uma conta. Rotas de personagens e produções validam o proprietário; tokens MCP só consultam/cancelam produções e personagens do seu proprietário. Gestão de provedores, skills e tokens é restrita a administradores.

## Limites
O rig atual usa segmentos rígidos cut-out com pivôs e IK de duas articulações, não deformação de malha. O editor oferece manipulação e timeline inicial, não uma suíte de composição com rotoscopia. Pesquisa educativa é preliminar e requer revisão de fontes. A declaração de licença de áudio é metadado fornecido pelo usuário, não verificação legal automática.
