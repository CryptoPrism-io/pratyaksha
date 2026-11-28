-- Save-first entries: the text is stored before the AI pipeline runs, and
-- processing_status records whether the analysis finished.
--
-- Additive and idempotent: rerun it after any failure. Each ADD COLUMN is
-- catalog-only on PostgreSQL 11+ (constant default or no default), so no
-- table rewrite; existing rows read 'done', 0 attempts and no client id.
-- The unique index is the one step that reads the table: a short build under
-- a SHARE lock that blocks writes, not reads, for its duration.
-- The running server names its columns, so it keeps working unchanged.

SET lock_timeout = '5s';

DO $$
BEGIN
  CREATE TYPE entry_processing_status AS ENUM ('pending', 'failed', 'done');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

ALTER TABLE entries
  ADD COLUMN IF NOT EXISTS processing_status entry_processing_status NOT NULL DEFAULT 'done',
  ADD COLUMN IF NOT EXISTS processing_error TEXT,
  ADD COLUMN IF NOT EXISTS processing_attempts SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS client_entry_id TEXT;

-- NULLs are distinct, so the 585 existing rows (no client id) never collide.
CREATE UNIQUE INDEX IF NOT EXISTS idx_entries_user_client_entry
  ON entries (user_id, client_entry_id);
