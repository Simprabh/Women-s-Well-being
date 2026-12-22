-- ============================================================================
-- Migration 007: Saved AI Prompts and Educational Learning Progress (Prompt 39)
-- ============================================================================
-- Additive migration ONLY. Does NOT alter or drop objects from 001–006.
-- Safe to review and run idempotently in Supabase PostgreSQL SQL Editor.
--
-- Cross-database design note:
--   * public.saved_prompts stores private, user-owned reusable AI prompts.
--     It is strictly isolated from AI monitoring tables and Gemini context.
--   * public.learning_progress stores private user completion state referencing
--     public educational learning modules/lessons authored in Cloud Firestore.
--     Because Firestore is an external NoSQL document store, there is
--     INTENTIONALLY NO PostgreSQL FOREIGN KEY on module_id or lesson_id.
--     The Express backend validates module_id and lesson_id existence and
--     pairing before inserting completion records.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Ownership immutability helper (idempotent)
-- ----------------------------------------------------------------------------
BEGIN;

CREATE OR REPLACE FUNCTION public.fn_enforce_user_id_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Ownership transfer denied: user_id cannot be modified.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. public.saved_prompts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saved_prompts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title VARCHAR(120),
  prompt_text VARCHAR(1200) NOT NULL,
  category VARCHAR(40),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_saved_prompts_text_non_empty
    CHECK (char_length(btrim(prompt_text)) BETWEEN 1 AND 1200),
  CONSTRAINT chk_saved_prompts_title_length
    CHECK (title IS NULL OR char_length(btrim(title)) BETWEEN 1 AND 120),
  CONSTRAINT chk_saved_prompts_category_allowlist
    CHECK (
      category IS NULL OR category IN (
        'Personal Safety',
        'Women''s Health',
        'PCOS',
        'Gender-Based Violence',
        'Self-Defence',
        'General Education',
        'Other'
      )
    )
);

CREATE INDEX IF NOT EXISTS idx_saved_prompts_user_updated
  ON public.saved_prompts (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_saved_prompts_user_category
  ON public.saved_prompts (user_id, category)
  WHERE category IS NOT NULL;

DROP TRIGGER IF EXISTS trg_saved_prompts_updated_at ON public.saved_prompts;
CREATE TRIGGER trg_saved_prompts_updated_at
  BEFORE UPDATE ON public.saved_prompts
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_saved_prompts_immutable_owner ON public.saved_prompts;
CREATE TRIGGER trg_saved_prompts_immutable_owner
  BEFORE UPDATE ON public.saved_prompts
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_enforce_user_id_immutable();

ALTER TABLE public.saved_prompts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.saved_prompts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.saved_prompts TO authenticated;

DROP POLICY IF EXISTS saved_prompts_select_own ON public.saved_prompts;
CREATE POLICY saved_prompts_select_own
  ON public.saved_prompts
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS saved_prompts_insert_own ON public.saved_prompts;
CREATE POLICY saved_prompts_insert_own
  ON public.saved_prompts
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS saved_prompts_update_own ON public.saved_prompts;
CREATE POLICY saved_prompts_update_own
  ON public.saved_prompts
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS saved_prompts_delete_own ON public.saved_prompts;
CREATE POLICY saved_prompts_delete_own
  ON public.saved_prompts
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

COMMENT ON TABLE public.saved_prompts IS
  'User-owned reusable AI prompt library. Voluntarily saved only; excluded from AI monitoring and never auto-submitted to Gemini.';

-- ----------------------------------------------------------------------------
-- 3. public.learning_progress
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.learning_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_id VARCHAR(80) NOT NULL,
  lesson_id VARCHAR(80) NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_learning_progress_module_id_format
    CHECK (module_id ~ '^[a-z0-9][a-z0-9_-]{1,79}$'),
  CONSTRAINT chk_learning_progress_lesson_id_format
    CHECK (lesson_id ~ '^[a-z0-9][a-z0-9_-]{1,79}$'),
  CONSTRAINT uq_learning_progress_user_module_lesson
    UNIQUE (user_id, module_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_learning_progress_user_completed
  ON public.learning_progress (user_id, completed_at DESC);

CREATE INDEX IF NOT EXISTS idx_learning_progress_user_module
  ON public.learning_progress (user_id, module_id);

DROP TRIGGER IF EXISTS trg_learning_progress_immutable_owner ON public.learning_progress;
CREATE TRIGGER trg_learning_progress_immutable_owner
  BEFORE UPDATE ON public.learning_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_enforce_user_id_immutable();

ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.learning_progress FROM PUBLIC, anon, authenticated;
-- The browser may read/delete its own records, but only the authenticated
-- Express endpoint may insert after validating the external catalog pair.
GRANT SELECT, DELETE ON TABLE public.learning_progress TO authenticated;
GRANT SELECT, INSERT ON TABLE public.learning_progress TO service_role;

DROP POLICY IF EXISTS learning_progress_select_own ON public.learning_progress;
CREATE POLICY learning_progress_select_own
  ON public.learning_progress
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS learning_progress_insert_own ON public.learning_progress;
-- No authenticated INSERT policy: direct PostgREST writes cannot bypass
-- the Express catalog validation.

DROP POLICY IF EXISTS learning_progress_delete_own ON public.learning_progress;
CREATE POLICY learning_progress_delete_own
  ON public.learning_progress
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

COMMENT ON TABLE public.learning_progress IS
  'Per-user educational lesson completion records referencing public Firestore learning_modules and learning_lessons IDs. No cross-DB FK; validated by backend API.';

COMMIT;
