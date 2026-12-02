-- Durable pipeline metadata; safe to apply more than once.
ALTER TABLE productions ADD COLUMN IF NOT EXISTS current_stage_key text;
ALTER TABLE productions ADD COLUMN IF NOT EXISTS started_at timestamptz;
ALTER TABLE productions ADD COLUMN IF NOT EXISTS completed_at timestamptz;
ALTER TABLE productions ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
ALTER TABLE productions ADD COLUMN IF NOT EXISTS storage_prefix text;
ALTER TABLE productions ADD COLUMN IF NOT EXISTS quality_report jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS sha256 text;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
CREATE TABLE IF NOT EXISTS locations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),production_id uuid REFERENCES productions(id) ON DELETE CASCADE,name text NOT NULL,description text NOT NULL,visual_manifest jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(production_id,name));
CREATE TABLE IF NOT EXISTS character_versions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,version int NOT NULL,manifest jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(character_id,version));
CREATE TABLE IF NOT EXISTS animations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),character_id uuid REFERENCES characters(id) ON DELETE CASCADE,production_id uuid REFERENCES productions(id) ON DELETE CASCADE,name text NOT NULL,kind text NOT NULL,manifest jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS audio_tracks(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),production_id uuid NOT NULL REFERENCES productions(id) ON DELETE CASCADE,scene_id uuid REFERENCES scenes(id) ON DELETE CASCADE,kind text NOT NULL,language text NOT NULL DEFAULT 'pt-BR',speaker text,storage_key text NOT NULL,manifest jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS timelines(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),production_id uuid NOT NULL UNIQUE REFERENCES productions(id) ON DELETE CASCADE,fps int NOT NULL DEFAULT 30,width int NOT NULL DEFAULT 1920,height int NOT NULL DEFAULT 1080,manifest jsonb NOT NULL,version int NOT NULL DEFAULT 1,updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS scene_tasks(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),production_id uuid NOT NULL REFERENCES productions(id) ON DELETE CASCADE,scene_id uuid REFERENCES scenes(id) ON DELETE CASCADE,task_type text NOT NULL,status text NOT NULL DEFAULT 'queued',attempts int NOT NULL DEFAULT 0,input jsonb NOT NULL DEFAULT '{}',output jsonb,error text,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS scene_tasks_queue_idx ON scene_tasks(status,created_at) WHERE status='queued';
CREATE INDEX IF NOT EXISTS assets_production_idx ON assets(production_id,kind);
CREATE INDEX IF NOT EXISTS agent_runs_production_idx ON agent_runs(production_id,started_at);
CREATE TABLE IF NOT EXISTS provider_configs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),provider text NOT NULL,capability text NOT NULL,config jsonb NOT NULL DEFAULT '{}',enabled boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(provider,capability));
CREATE TABLE IF NOT EXISTS skill_revisions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),skill_id uuid NOT NULL REFERENCES skills(id) ON DELETE CASCADE,version text NOT NULL,instructions text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(skill_id,version));
INSERT INTO skills(name,description,category,version,instructions,authorized_agents) VALUES
('episode-bible','Define a série, a continuidade e a bíblia do episódio','direction','1.0.0','Preserve originalidade, faixa etária, continuidade e objetivos educativos.','["Diretor","Produtor"]'),
('child-story-structure','Estruture narrativa infantil em atos e cenas','writing','1.0.0','Use conflito leve, repetição adequada à idade, resolução positiva e diálogos naturais em pt-BR.','["Roteirista","Diretor"]'),
('character-sheet','Crie fichas de personagens originais e reutilizáveis','characters','1.0.0','Descreva silhueta, proporções, paleta, partes articuláveis, expressões e voz sem imitar IP existente.','["Designer de Personagens","Diretor de Arte"]'),
('scene-manifest','Converta uma cena em manifesto de produção estruturado','animation','1.0.0','Retorne cenário, personagens, ações temporizadas, falas, câmera e áudio como dados estruturados.','["Cenógrafo","Animador 2D","Editor"]'),
('child-safety-review','Revise conteúdo para adequação infantil','quality','1.0.0','Sinalize linguagem, medo, violência, estereótipos, riscos e fatos educativos não verificados.','["Auditor de Qualidade"]')
ON CONFLICT(name) DO NOTHING;
