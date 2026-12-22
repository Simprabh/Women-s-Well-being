-- ============================================================================
-- Day 14 / Prompt 39 SQL Verification Script (Transactional Rollback Safe)
-- ============================================================================
-- Purpose:
--   Verify public.saved_prompts and public.learning_progress schema objects,
--   constraints, duplicate prevention, RLS status, policies, and grants
--   WITHOUT leaving synthetic rows in the database.
--
-- Prerequisites:
--   Migration 007_saved_prompts_and_learning_progress.sql applied to target DB.
--   Do NOT run against production unless reviewed by database administrator.
-- ============================================================================

BEGIN;

-- 1. Confirm tables exist in public schema
SELECT table_name, table_type
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('saved_prompts', 'learning_progress')
ORDER BY table_name;

-- 2. Confirm Row-Level Security is enabled on both tables
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('saved_prompts', 'learning_progress')
ORDER BY tablename;

-- 3. Confirm expected RLS policies exist and target authenticated role
SELECT tablename, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('saved_prompts', 'learning_progress')
ORDER BY tablename, policyname;

-- 4. Confirm anon/PUBLIC have zero table privileges
SELECT table_name, grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('saved_prompts', 'learning_progress')
  AND grantee IN ('PUBLIC', 'anon')
ORDER BY table_name, grantee;

-- 5. Confirm UNIQUE & CHECK constraints exist (including absence of cross-DB FK)
SELECT tc.table_name, tc.constraint_name, tc.constraint_type
FROM information_schema.table_constraints tc
WHERE tc.table_schema = 'public'
  AND tc.table_name IN ('saved_prompts', 'learning_progress')
ORDER BY tc.table_name, tc.constraint_type, tc.constraint_name;

-- 6. Confirm indexes exist
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('saved_prompts', 'learning_progress')
ORDER BY tablename, indexname;

-- 7. Behavioral constraint assertions inside savepoint (requires 2 auth.users rows)
DO $$
DECLARE
  v_user_a UUID;
  v_user_b UUID;
  v_prompt_id UUID;
  v_progress_id UUID;
BEGIN
  IF has_table_privilege('authenticated', 'public.learning_progress', 'INSERT')
     OR has_table_privilege('authenticated', 'public.learning_progress', 'UPDATE') THEN
    RAISE EXCEPTION 'FAIL: browser role can bypass learning catalog validation';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.learning_progress', 'INSERT') THEN
    RAISE EXCEPTION 'FAIL: server progress writer lacks permission';
  END IF;
  SELECT id INTO v_user_a FROM auth.users ORDER BY created_at LIMIT 1;
  SELECT id INTO v_user_b FROM auth.users WHERE id <> v_user_a ORDER BY created_at LIMIT 1;

  IF v_user_a IS NULL THEN
    RAISE NOTICE 'Skipping live row assertions: no auth.users fixtures present.';
    RETURN;
  END IF;

  -- Valid saved_prompt insert
  INSERT INTO public.saved_prompts (user_id, title, prompt_text, category)
  VALUES (v_user_a, 'Test Safety Prompt', 'What steps help with situational awareness?', 'Personal Safety')
  RETURNING id INTO v_prompt_id;

  -- Reject blank prompt_text
  BEGIN
    INSERT INTO public.saved_prompts (user_id, prompt_text) VALUES (v_user_a, '   ');
    RAISE EXCEPTION 'FAIL: blank prompt_text should have been rejected';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: blank prompt_text rejected by check constraint';
  END;

  -- Reject invalid category
  BEGIN
    INSERT INTO public.saved_prompts (user_id, prompt_text, category)
    VALUES (v_user_a, 'Valid prompt text', 'UnapprovedCategory');
    RAISE EXCEPTION 'FAIL: invalid category should have been rejected';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: invalid category rejected by check constraint';
  END;

  -- Reject ownership transfer
  IF v_user_b IS NOT NULL THEN
    BEGIN
      UPDATE public.saved_prompts SET user_id = v_user_b WHERE id = v_prompt_id;
      RAISE EXCEPTION 'FAIL: ownership transfer should have been rejected';
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS: user_id ownership transfer rejected by trigger';
    END;
  END IF;

  -- Valid learning_progress insert & duplicate prevention
  INSERT INTO public.learning_progress (user_id, module_id, lesson_id)
  VALUES (v_user_a, 'personal-safety-fundamentals', 'ps-situational-awareness')
  RETURNING id INTO v_progress_id;

  BEGIN
    INSERT INTO public.learning_progress (user_id, module_id, lesson_id)
    VALUES (v_user_a, 'personal-safety-fundamentals', 'ps-situational-awareness');
    RAISE EXCEPTION 'FAIL: duplicate completion should have been rejected';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS: duplicate completion rejected by unique constraint';
  END;

  -- Reject invalid module_id format
  BEGIN
    INSERT INTO public.learning_progress (user_id, module_id, lesson_id)
    VALUES (v_user_a, '../bad path', 'ps-situational-awareness');
    RAISE EXCEPTION 'FAIL: invalid module_id should have been rejected';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: invalid module_id rejected by check constraint';
  END;
  -- Test real RLS policies using the authenticated database role.
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  IF current_user <> 'authenticated' OR
     NOT EXISTS (SELECT 1 FROM public.saved_prompts WHERE id = v_prompt_id) OR
     NOT EXISTS (SELECT 1 FROM public.learning_progress WHERE id = v_progress_id) THEN
    RAISE EXCEPTION 'FAIL: expected own records under authenticated RLS';
  END IF;
  BEGIN
    INSERT INTO public.learning_progress (user_id,module_id,lesson_id)
      VALUES (v_user_a,'invalid-module','invalid-lesson');
    RAISE EXCEPTION 'FAIL: direct learning progress insertion unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS: direct learning progress inserts denied';
  END;
  IF v_user_b IS NOT NULL THEN
    PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b, 'role', 'authenticated')::text, true);
    IF EXISTS (SELECT 1 FROM public.saved_prompts WHERE id = v_prompt_id)
       OR EXISTS (SELECT 1 FROM public.learning_progress WHERE id = v_progress_id) THEN
      RAISE EXCEPTION 'FAIL: another user could read private records';
    END IF;
    RAISE NOTICE 'PASS: cross-user isolation under authenticated RLS';
  ELSE
    RAISE NOTICE 'SKIP: cross-user RLS check requires a second auth user';
  END IF;
  EXECUTE 'RESET ROLE';
END;
$$;

ROLLBACK;
