CREATE OR REPLACE FUNCTION capture_skill_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.instructions IS DISTINCT FROM NEW.instructions OR OLD.version IS DISTINCT FROM NEW.version THEN
    INSERT INTO skill_revisions(skill_id,version,instructions) VALUES(OLD.id,OLD.version,OLD.instructions)
    ON CONFLICT(skill_id,version) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS skills_revision_before_update ON skills;
CREATE TRIGGER skills_revision_before_update BEFORE UPDATE ON skills
FOR EACH ROW EXECUTE FUNCTION capture_skill_revision();
