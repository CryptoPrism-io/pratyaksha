-- Public pages (/u/<handle>): one small snapshot per person, built on their own device
-- from what they chose to show. Public routes read only this table, never entries.
--
-- Additive and idempotent: a new table and one index, nothing existing is touched, so
-- it can be rerun after any failure. The running server does not read this table until
-- the public-page routes are deployed.
--
-- user_id is the Firebase uid (as sent in sign-in tokens), not users.id, and has no
-- foreign key: the routes never join to the journal. Deleting the row is how a person
-- turns their page off.

SET lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public_profiles (
  handle      TEXT PRIMARY KEY CHECK (handle ~ '^[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$'),
  user_id     TEXT NOT NULL UNIQUE,
  snapshot    JSONB NOT NULL,
  on_wall     BOOLEAN NOT NULL DEFAULT FALSE,
  hidden      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- For the wall of journeys (not built yet): the pages that asked to be listed.
CREATE INDEX IF NOT EXISTS idx_public_profiles_wall
  ON public_profiles (updated_at DESC)
  WHERE on_wall AND NOT hidden;
