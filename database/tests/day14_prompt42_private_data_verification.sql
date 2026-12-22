-- Run after migration 010. All test rows roll back; no real user records are changed.
BEGIN;
DO $$
DECLARE
  t text;
  owner_id uuid;
  other_id uuid;
  conversation_id uuid;
  wellness_id uuid;
BEGIN
  FOREACH t IN ARRAY ARRAY['saved_ai_conversations','private_wellness_logs'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=t AND c.relrowsecurity) THEN
      RAISE EXCEPTION 'Missing RLS: %', t;
    END IF;
    IF has_table_privilege('anon','public.'||t,'SELECT,INSERT,UPDATE,DELETE')
       OR has_table_privilege('authenticated','public.'||t,'UPDATE') THEN
      RAISE EXCEPTION 'Unexpected privileges: %', t;
    END IF;
  END LOOP;
  SELECT id INTO owner_id FROM auth.users ORDER BY created_at LIMIT 1;
  SELECT id INTO other_id FROM auth.users WHERE id <> owner_id ORDER BY created_at LIMIT 1;
  IF owner_id IS NULL OR other_id IS NULL THEN
    RAISE NOTICE 'Catalog checks passed. Behavioral tests require two test accounts.';
    RETURN;
  END IF;
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
  INSERT INTO public.saved_ai_conversations(user_id,title,messages)
    VALUES(owner_id,'Rollback-only test','[{"role":"user","content":"Test question"},{"role":"assistant","content":"Test answer"}]'::jsonb)
    RETURNING id INTO conversation_id;
  INSERT INTO public.private_wellness_logs(user_id,log_date,pain_level)
    VALUES(owner_id,DATE '1900-01-01',0) RETURNING id INTO wellness_id;
  IF NOT EXISTS (SELECT 1 FROM public.saved_ai_conversations WHERE id=conversation_id)
    OR NOT EXISTS (SELECT 1 FROM public.private_wellness_logs WHERE id=wellness_id AND is_synthetic_data=false AND pain_level=0) THEN
    RAISE EXCEPTION 'Owner read/default flag failed';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',other_id::text,true);
  IF EXISTS (SELECT 1 FROM public.saved_ai_conversations WHERE id=conversation_id)
    OR EXISTS (SELECT 1 FROM public.private_wellness_logs WHERE id=wellness_id) THEN
    RAISE EXCEPTION 'Cross-account read allowed';
  END IF;
  DELETE FROM public.saved_ai_conversations WHERE id=conversation_id;
  IF FOUND THEN RAISE EXCEPTION 'Cross-account chat delete allowed'; END IF;
  DELETE FROM public.private_wellness_logs WHERE id=wellness_id;
  IF FOUND THEN RAISE EXCEPTION 'Cross-account wellness delete allowed'; END IF;
  BEGIN
    INSERT INTO public.saved_ai_conversations(user_id,title,messages) VALUES(owner_id,'Unauthorized insert','[{"role":"user","content":"Test"}]'::jsonb);
    RAISE EXCEPTION 'Cross-account insert allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.private_wellness_logs(user_id,log_date,pain_level) VALUES(owner_id,DATE '1900-01-02',0);
    RAISE EXCEPTION 'Cross-account wellness insert allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
  DELETE FROM public.saved_ai_conversations WHERE id=conversation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Owner chat delete failed'; END IF;
  DELETE FROM public.private_wellness_logs WHERE id=wellness_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Owner wellness delete failed'; END IF;
  EXECUTE 'RESET ROLE';
  RAISE NOTICE 'Migration 010: catalog, account isolation, and owner deletion checks passed.';
END $$;
ROLLBACK;

SELECT count(*) AS application_tables, sum(column_count) AS total_columns
FROM (SELECT table_name,count(*) AS column_count FROM information_schema.columns
      WHERE table_schema='public' AND table_name IN
      (SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE')
      GROUP BY table_name) counts;
