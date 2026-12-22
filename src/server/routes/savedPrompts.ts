import { Router, type RequestHandler } from 'express';
import {
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';
import {
  isValidUuid,
  mapSavedPromptsDbError,
  normalizePromptCategory,
  sanitizeSavedPromptSearch,
  validateSavedPromptInput,
} from '../lib/savedPromptsValidation.js';
import type { SavedPromptRecord, SavedPromptsListResponse } from '../../types/safestride.js';

const SAVED_PROMPT_COLUMNS = 'id, user_id, title, prompt_text, category, created_at, updated_at';

export interface SavedPromptsRouterDeps {
  authMiddleware?: RequestHandler;
}

export function createSavedPromptsRouter(deps: SavedPromptsRouterDeps = {}) {
  const router = Router();
  const auth = deps.authMiddleware ?? requireSupabaseAuth;

  router.use(auth);
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

  // GET /api/saved-prompts — list current user's saved prompts with optional search & category filters
  router.get('/', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const search = sanitizeSavedPromptSearch(req.query.search ?? req.query.q);
    const categoryParsed = normalizePromptCategory(req.query.category);
    if (!categoryParsed.ok) {
      res.status(400).json({ error: categoryParsed.error });
      return;
    }

    let query = authCtx.supabase
      .from('saved_prompts')
      .select(SAVED_PROMPT_COLUMNS)
      .eq('user_id', authCtx.user.id)
      .order('updated_at', { ascending: false });

    if (categoryParsed.value) {
      query = query.eq('category', categoryParsed.value);
    }

    const { data, error } = await query;
    if (error) {
      const mapped = mapSavedPromptsDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const allRows = (data ?? []) as SavedPromptRecord[];
    // Case-insensitive literal substring filter in app layer to avoid PostgREST filter syntax injection
    const needle = search ? search.toLowerCase() : null;
    const filtered = needle
      ? allRows.filter((row) => {
          const title = (row.title ?? '').toLowerCase();
          const text = (row.prompt_text ?? '').toLowerCase();
          const cat = (row.category ?? '').toLowerCase();
          return title.includes(needle) || text.includes(needle) || cat.includes(needle);
        })
      : allRows;

    const payload: SavedPromptsListResponse = {
      items: filtered,
      filters: {
        search,
        category: categoryParsed.value,
      },
      totalCount: filtered.length,
      retrievedAt: new Date().toISOString(),
    };

    res.json(payload);
  });

  // GET /api/saved-prompts/:id — fetch a single prompt owned by authenticated user
  router.get('/:id', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { id } = req.params;
    if (!isValidUuid(id)) {
      res.status(400).json({ error: 'Invalid saved prompt ID.' });
      return;
    }

    const { data, error } = await authCtx.supabase
      .from('saved_prompts')
      .select(SAVED_PROMPT_COLUMNS)
      .eq('id', id)
      .eq('user_id', authCtx.user.id)
      .maybeSingle();

    if (error) {
      const mapped = mapSavedPromptsDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }
    if (!data) {
      res.status(404).json({ error: 'Saved prompt not found.' });
      return;
    }

    res.json({ item: data as SavedPromptRecord });
  });

  // POST /api/saved-prompts — voluntarily save a prompt (0 Gemini token calls, isolated from AI monitoring)
  router.post('/', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const parsed = validateSavedPromptInput(req.body, { partial: false });
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const { data, error } = await authCtx.supabase
      .from('saved_prompts')
      .insert({
        user_id: authCtx.user.id,
        title: parsed.value.title ?? null,
        prompt_text: parsed.value.prompt_text,
        category: parsed.value.category ?? null,
      })
      .select(SAVED_PROMPT_COLUMNS)
      .single();

    if (error) {
      const mapped = mapSavedPromptsDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    res.status(201).json({ item: data as SavedPromptRecord });
  });

  const handleUpdate = async (req: AuthenticatedRequest, res: import('express').Response) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { id } = req.params;
    if (!isValidUuid(id)) {
      res.status(400).json({ error: 'Invalid saved prompt ID.' });
      return;
    }

    const parsed = validateSavedPromptInput(req.body, { partial: true });
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const updatePayload: Record<string, unknown> = {};
    if ('title' in parsed.value) updatePayload.title = parsed.value.title ?? null;
    if ('prompt_text' in parsed.value) updatePayload.prompt_text = parsed.value.prompt_text;
    if ('category' in parsed.value) updatePayload.category = parsed.value.category ?? null;

    const { data, error } = await authCtx.supabase
      .from('saved_prompts')
      .update(updatePayload)
      .eq('id', id)
      .eq('user_id', authCtx.user.id)
      .select(SAVED_PROMPT_COLUMNS)
      .maybeSingle();

    if (error) {
      const mapped = mapSavedPromptsDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }
    if (!data) {
      res.status(404).json({ error: 'Saved prompt not found.' });
      return;
    }

    res.json({ item: data as SavedPromptRecord });
  };

  router.patch('/:id', handleUpdate);
  router.put('/:id', handleUpdate);

  // DELETE /api/saved-prompts/:id — permanently remove owned prompt
  router.delete('/:id', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { id } = req.params;
    if (!isValidUuid(id)) {
      res.status(400).json({ error: 'Invalid saved prompt ID.' });
      return;
    }

    const { data, error } = await authCtx.supabase
      .from('saved_prompts')
      .delete()
      .eq('id', id)
      .eq('user_id', authCtx.user.id)
      .select('id')
      .maybeSingle();

    if (error) {
      const mapped = mapSavedPromptsDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }
    if (!data) {
      res.status(404).json({ error: 'Saved prompt not found.' });
      return;
    }

    res.json({ deleted: true, id: data.id });
  });

  return router;
}

export default createSavedPromptsRouter();
