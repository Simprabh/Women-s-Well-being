import { Router } from 'express';
import { requireSupabaseAuth, type AuthenticatedRequest } from '../middleware/requireAuth.js';
import { isValidUuid } from '../lib/savedPromptsValidation.js';
import { validateConversation } from '../lib/savedConversationsValidation.js';

const router = Router();
router.use(requireSupabaseAuth);
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
const LIST = 'id, title, created_at';
const DETAIL = 'id, title, created_at, messages';

router.get('/', async (req: AuthenticatedRequest, res) => {
  const auth = req.auth;
  if (!auth) { res.status(401).json({ error: 'Sign in required.' }); return; }
  const { data, error } = await auth.supabase.from('saved_ai_conversations').select(LIST).eq('user_id', auth.user.id).order('created_at', { ascending: false });
  if (error) { res.status(503).json({ error: 'Saved conversations are unavailable.' }); return; }
  res.json({ items: data ?? [] });
});
router.get('/:id', async (req: AuthenticatedRequest, res) => {
  const auth = req.auth;
  if (!auth) { res.status(401).json({ error: 'Sign in required.' }); return; }
  if (!isValidUuid(req.params.id)) { res.status(400).json({ error: 'Invalid conversation ID.' }); return; }
  const { data, error } = await auth.supabase.from('saved_ai_conversations').select(DETAIL).eq('user_id', auth.user.id).eq('id', req.params.id).maybeSingle();
  if (error) { res.status(503).json({ error: 'Unable to open the saved conversation.' }); return; }
  if (!data) { res.status(404).json({ error: 'Conversation not found.' }); return; }
  res.json({ item: data });
});
router.post('/', async (req: AuthenticatedRequest, res) => {
  const auth = req.auth;
  if (!auth) { res.status(401).json({ error: 'Sign in required.' }); return; }
  const parsed = validateConversation(req.body);
  if (!parsed.ok) { res.status(400).json({ error: parsed.error }); return; }
  const { data, error } = await auth.supabase.from('saved_ai_conversations').insert({ ...parsed.value, user_id: auth.user.id }).select(LIST).single();
  if (error) { res.status(503).json({ error: 'Unable to save the conversation.' }); return; }
  res.status(201).json({ item: data });
});
router.delete('/:id', async (req: AuthenticatedRequest, res) => {
  const auth = req.auth;
  if (!auth) { res.status(401).json({ error: 'Sign in required.' }); return; }
  if (!isValidUuid(req.params.id)) { res.status(400).json({ error: 'Invalid conversation ID.' }); return; }
  const { data, error } = await auth.supabase.from('saved_ai_conversations').delete().eq('user_id', auth.user.id).eq('id', req.params.id).select('id').maybeSingle();
  if (error) { res.status(503).json({ error: 'Unable to delete the conversation.' }); return; }
  if (!data) { res.status(404).json({ error: 'Conversation not found.' }); return; }
  res.json({ deleted: true });
});

export default router;
