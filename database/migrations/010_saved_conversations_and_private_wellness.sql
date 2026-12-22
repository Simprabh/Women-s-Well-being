BEGIN;

-- Validate structural invariants at the database layer even for direct authenticated requests.
CREATE OR REPLACE FUNCTION public.fn_valid_saved_chat_messages(payload jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog, public AS $$
DECLARE m jsonb;
BEGIN
  IF jsonb_typeof(payload) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(payload) NOT BETWEEN 1 AND 60 OR octet_length(payload::text) > 200000 THEN RETURN false; END IF;
  FOR m IN SELECT value FROM jsonb_array_elements(payload) LOOP
    IF jsonb_typeof(m) IS DISTINCT FROM 'object'
      OR coalesce(m->>'role','') NOT IN ('user','assistant')
      OR jsonb_typeof(m->'content') IS DISTINCT FROM 'string'
      OR length(btrim(m->>'content')) NOT BETWEEN 1 AND 20000 THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.fn_valid_saved_chat_messages(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_valid_saved_chat_messages(jsonb) TO authenticated;

-- User-selected chat snapshots; not part of Gemini monitoring or automatic history.
CREATE TABLE IF NOT EXISTS public.saved_ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title varchar(120) NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 120),
  messages jsonb NOT NULL CHECK (public.fn_valid_saved_chat_messages(messages)),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_saved_ai_conversations_user_created
  ON public.saved_ai_conversations(user_id, created_at DESC);
ALTER TABLE public.saved_ai_conversations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.saved_ai_conversations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.saved_ai_conversations TO authenticated;
DROP POLICY IF EXISTS saved_ai_conversations_read ON public.saved_ai_conversations;
DROP POLICY IF EXISTS saved_ai_conversations_create ON public.saved_ai_conversations;
DROP POLICY IF EXISTS saved_ai_conversations_delete ON public.saved_ai_conversations;
CREATE POLICY saved_ai_conversations_read ON public.saved_ai_conversations FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY saved_ai_conversations_create ON public.saved_ai_conversations FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY saved_ai_conversations_delete ON public.saved_ai_conversations FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Never repurpose the existing academic pcos_logs table or its synthetic-only policies.
CREATE TABLE IF NOT EXISTS public.private_wellness_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date date NOT NULL DEFAULT CURRENT_DATE,
  cycle_day smallint CHECK (cycle_day BETWEEN 1 AND 180),
  pain_level smallint CHECK (pain_level BETWEEN 0 AND 10),
  fatigue_level smallint CHECK (fatigue_level BETWEEN 0 AND 10),
  acne_severity smallint CHECK (acne_severity BETWEEN 0 AND 5),
  sleep_hours numeric(3,1) CHECK (sleep_hours BETWEEN 0 AND 24),
  mood_category varchar(30) CHECK (mood_category IN ('calm','steady','tired','anxious','irritable','low')),
  is_synthetic_data boolean NOT NULL DEFAULT false CHECK (is_synthetic_data = false),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, log_date),
  CHECK (num_nonnulls(cycle_day,pain_level,fatigue_level,acne_severity,sleep_hours,mood_category) > 0)
);
ALTER TABLE public.private_wellness_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.private_wellness_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.private_wellness_logs TO authenticated;
DROP POLICY IF EXISTS private_wellness_read ON public.private_wellness_logs;
DROP POLICY IF EXISTS private_wellness_create ON public.private_wellness_logs;
DROP POLICY IF EXISTS private_wellness_delete ON public.private_wellness_logs;
CREATE POLICY private_wellness_read ON public.private_wellness_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY private_wellness_create ON public.private_wellness_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY private_wellness_delete ON public.private_wellness_logs FOR DELETE TO authenticated USING (auth.uid() = user_id);
COMMIT;
