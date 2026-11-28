-- Save-first entries: the text is stored before the AI pipeline runs, and
-- processing_status records whether the analysis finished.
-- Additive and idempotent. On PostgreSQL 11+ ADD COLUMN with a constant
-- default only updates the catalog: no table rewrite, existing rows read 'done'.

DO $$
BEGIN
  CREATE TYPE entry_processing_status AS ENUM ('pending', 'failed', 'done');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

ALTER TABLE entries
  ADD COLUMN IF NOT EXISTS processing_status entry_processing_status NOT NULL DEFAULT 'done',
  ADD COLUMN IF NOT EXISTS processing_error TEXT;
