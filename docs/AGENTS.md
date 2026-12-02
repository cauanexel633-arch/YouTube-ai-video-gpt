# Agentes do estúdio

Cada agente recebe um contrato de entrada/saída versionado e devolve artefatos estruturados. O Diretor é o único responsável por consolidar o plano e coordenar dependências.

| Agente | Responsabilidade | Saída principal |
|---|---|---|
| Diretor | Interpreta tema, público e duração; coordena a produção | Episode Bible + plano de tarefas |
| Pesquisador | Pesquisa fatos e sinaliza incertezas | Research brief com fontes |
| Roteirista | História, diálogos e narração | Script por cena |
| Produtor | Orçamento de tempo, assets e cronograma | Production plan |
| Diretor de arte e cor | Paleta, composição, cenários e continuidade | Visual bible |
| Designer de personagens | Cria personagens originais | Character bible + rig manifest |
| Cenógrafo | Ambientes, props e fundos | Scene manifests |
| Animador 2D | Poses, timing, ciclos e transições | Animation tracks |
| Dublagem PT-BR | Vozes, pronúncia, interpretação e mix | Audio stems + voice manifest |
| Lip-sync | Alinha fonemas/visemas com áudio | Viseme timeline |
| Editor/render | Monta cenas, mixa áudio e renderiza | MP4 + metadata |
| Auditor | Segurança, originalidade, direitos e QC técnico | Review report |

## Personagens originais

Cada personagem deve ter nome, silhueta, proporções, paleta, traços, personalidade, voz e rig próprios. Antes de aprovar, verificar semelhança excessiva com personagens conhecidos, marcas, roupas, logos e designs protegidos. Guardar referências de criação e histórico de versões. Não aceitar prompts que peçam reprodução direta de personagens protegidos.

## Política de dublagem

O padrão inicial é português brasileiro. Vozes devem ser geradas com modelos/licenças adequados e armazenar identificação do modelo, versão, licença e consentimento quando houver voz de pessoa real. Não clonar vozes reais sem autorização.
