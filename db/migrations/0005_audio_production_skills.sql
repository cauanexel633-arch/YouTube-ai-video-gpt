INSERT INTO skills(name,description,category,version,instructions,authorized_agents) VALUES
('production-breakdown','Planeje dependências, cronograma, assets reutilizáveis e riscos','production','1.0.0','Crie um plano por etapas com dependências explícitas, assets reutilizáveis, riscos e preferência por ferramentas locais e gratuitas.','["Produtor"]'),
('audio-story-design','Planeje vozes, trilha e efeitos sonoros com direitos claros','audio','1.0.0','Defina direção vocal, intenção musical e efeitos por cena. Só use áudio original ou licenciado; não assuma licença.','["Diretor de Áudio","Música e Efeitos","Dublagem"]'),
('phoneme-viseme-alignment','Prepare áudio e dados de sincronização labial','lipsync','1.0.0','Priorize alinhamento fonético real do áudio, timestamps e visemas; não estime apenas pela duração do texto.','["Lip-sync","Dublagem"]'),
('scene-composition','Componha camadas, cenário, personagens e câmera','editing','1.0.0','Organize composição 2D por camadas e mantenha continuidade entre cenas.','["Editor","Animador 2D","Cenógrafo"]')
ON CONFLICT(name) DO NOTHING;
