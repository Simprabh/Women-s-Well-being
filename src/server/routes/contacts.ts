import { Router } from 'express';
import {
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';

const router = Router();

const MAX_EMERGENCY_CONTACTS = 5;
const CONTACT_SELECT_COLUMNS =
  'id, user_id, contact_name, relationship, phone_number, email, priority_order, is_active, created_at, updated_at';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHONE_REGEX = /^[+0-9 ()-]{6,30}$/;
const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const FORBIDDEN_FIELDS = ['id', 'user_id', 'created_at', 'updated_at'] as const;

function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function validatePhoneNumber(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Phone number is required.' };
  }
  const trimmed = normalizeText(raw);
  if (!PHONE_REGEX.test(trimmed)) {
    return {
      ok: false,
      error:
        'Phone number must be 6–30 characters using digits, spaces, +, -, or parentheses.',
    };
  }
  const digitCount = trimmed.replace(/\D/g, '').length;
  if (digitCount < 6 || digitCount > 20) {
    return {
      ok: false,
      error: 'Phone number must contain between 6 and 20 digits.',
    };
  }
  return { ok: true, value: trimmed };
}

function validateOptionalEmail(
  raw: unknown
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: null };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Email address must be text.' };
  }
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (trimmed.length > 255 || !EMAIL_REGEX.test(trimmed)) {
    return { ok: false, error: 'Please provide a valid optional email address.' };
  }
  return { ok: true, value: trimmed };
}

function validatePriorityOrder(
  raw: unknown
): { ok: true; value: number } | { ok: false; error: string } {
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  if (!Number.isInteger(num) || num < 1 || num > MAX_EMERGENCY_CONTACTS) {
    return {
      ok: false,
      error: `Priority position must be an integer between 1 and ${MAX_EMERGENCY_CONTACTS}.`,
    };
  }
  return { ok: true, value: num };
}

router.use(requireSupabaseAuth);

/**
 * GET /api/contacts
 * Lists emergency contacts owned by the authenticated user under RLS.
 */
router.get('/', async (req: AuthenticatedRequest, res) => {
  const auth = req.auth;
  if (!auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const { data, error } = await auth.supabase
    .from('emergency_contacts')
    .select(CONTACT_SELECT_COLUMNS)
    .eq('user_id', auth.user.id)
    .order('priority_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    res.status(500).json({ error: 'Unable to retrieve emergency contacts.' });
    return;
  }

  res.json({ contacts: data ?? [] });
});

/**
 * POST /api/contacts
 * Creates a new emergency contact for the authenticated user (max 5 slots, unique priority).
 */
router.post('/', async (req: AuthenticatedRequest, res) => {
  const auth = req.auth;
  if (!auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  for (const field of FORBIDDEN_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      res.status(403).json({
        error: `Field "${field}" is server-managed and cannot be supplied by the client.`,
      });
      return;
    }
  }

  if (typeof body.contact_name !== 'string') {
    res.status(400).json({ error: 'Contact name is required.' });
    return;
  }
  const contactName = normalizeText(body.contact_name);
  if (contactName.length < 1 || contactName.length > 120) {
    res.status(400).json({
      error: 'Contact name must be between 1 and 120 characters.',
    });
    return;
  }

  if (typeof body.relationship !== 'string') {
    res.status(400).json({ error: 'Relationship is required.' });
    return;
  }
  const relationship = normalizeText(body.relationship);
  if (relationship.length < 1 || relationship.length > 60) {
    res.status(400).json({
      error: 'Relationship must be between 1 and 60 characters.',
    });
    return;
  }

  const phoneCheck = validatePhoneNumber(body.phone_number);
  if (!phoneCheck.ok) {
    res.status(400).json({ error: phoneCheck.error });
    return;
  }

  const emailCheck = validateOptionalEmail(body.email);
  if (!emailCheck.ok) {
    res.status(400).json({ error: emailCheck.error });
    return;
  }

  const priorityCheck = validatePriorityOrder(body.priority_order);
  if (!priorityCheck.ok) {
    res.status(400).json({ error: priorityCheck.error });
    return;
  }

  const isActive =
    body.is_active === undefined
      ? true
      : typeof body.is_active === 'boolean'
        ? body.is_active
        : null;
  if (isActive === null) {
    res.status(400).json({ error: 'Active status must be a boolean.' });
    return;
  }

  // Verify existing contact capacity (max 5 slots per user)
  const { data: existingContacts, error: listError } = await auth.supabase
    .from('emergency_contacts')
    .select('id, priority_order')
    .eq('user_id', auth.user.id);

  if (listError) {
    res.status(500).json({ error: 'Unable to verify emergency contact capacity.' });
    return;
  }

  if ((existingContacts?.length ?? 0) >= MAX_EMERGENCY_CONTACTS) {
    res.status(409).json({
      error: `Maximum of ${MAX_EMERGENCY_CONTACTS} emergency contacts reached. Remove an existing contact before adding another.`,
      code: 'MAX_CONTACTS_REACHED',
    });
    return;
  }

  if (existingContacts?.some((c) => c.priority_order === priorityCheck.value)) {
    res.status(409).json({
      error: `Priority position ${priorityCheck.value} is already assigned to another contact. Choose a different priority slot.`,
      code: 'DUPLICATE_PRIORITY_ORDER',
    });
    return;
  }

  const { data: created, error: insertError } = await auth.supabase
    .from('emergency_contacts')
    .insert({
      user_id: auth.user.id,
      contact_name: contactName,
      relationship,
      phone_number: phoneCheck.value,
      email: emailCheck.value,
      priority_order: priorityCheck.value,
      is_active: isActive,
    })
    .select(CONTACT_SELECT_COLUMNS)
    .single();

  if (insertError) {
    if (insertError.code === '23505') {
      res.status(409).json({
        error: `Priority position ${priorityCheck.value} is already assigned to another contact.`,
        code: 'DUPLICATE_PRIORITY_ORDER',
      });
      return;
    }
    if (insertError.code === '23503') {
      res.status(409).json({
        error: 'Your user profile is not initialized yet. Please refresh your profile and try again.',
        code: 'PROFILE_REQUIRED',
      });
      return;
    }
    res.status(500).json({ error: 'Unable to save emergency contact.' });
    return;
  }

  res.status(201).json({ contact: created });
});

/**
 * PATCH /api/contacts/:id
 * Updates an authenticated user's own emergency contact under RLS.
 */
router.patch('/:id', async (req: AuthenticatedRequest, res) => {
  const auth = req.auth;
  if (!auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const contactId = req.params.id;
  if (!UUID_REGEX.test(contactId)) {
    res.status(400).json({ error: 'Invalid emergency contact identifier.' });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  for (const field of FORBIDDEN_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      res.status(403).json({
        error: `Field "${field}" is immutable or server-managed and cannot be modified.`,
      });
      return;
    }
  }

  const updates: {
    contact_name?: string;
    relationship?: string;
    phone_number?: string;
    email?: string | null;
    priority_order?: number;
    is_active?: boolean;
  } = {};

  if (Object.prototype.hasOwnProperty.call(body, 'contact_name')) {
    if (typeof body.contact_name !== 'string') {
      res.status(400).json({ error: 'Contact name must be text.' });
      return;
    }
    const trimmed = normalizeText(body.contact_name);
    if (trimmed.length < 1 || trimmed.length > 120) {
      res.status(400).json({
        error: 'Contact name must be between 1 and 120 characters.',
      });
      return;
    }
    updates.contact_name = trimmed;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'relationship')) {
    if (typeof body.relationship !== 'string') {
      res.status(400).json({ error: 'Relationship must be text.' });
      return;
    }
    const trimmed = normalizeText(body.relationship);
    if (trimmed.length < 1 || trimmed.length > 60) {
      res.status(400).json({
        error: 'Relationship must be between 1 and 60 characters.',
      });
      return;
    }
    updates.relationship = trimmed;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'phone_number')) {
    const phoneCheck = validatePhoneNumber(body.phone_number);
    if (!phoneCheck.ok) {
      res.status(400).json({ error: phoneCheck.error });
      return;
    }
    updates.phone_number = phoneCheck.value;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'email')) {
    const emailCheck = validateOptionalEmail(body.email);
    if (!emailCheck.ok) {
      res.status(400).json({ error: emailCheck.error });
      return;
    }
    updates.email = emailCheck.value;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'priority_order')) {
    const priorityCheck = validatePriorityOrder(body.priority_order);
    if (!priorityCheck.ok) {
      res.status(400).json({ error: priorityCheck.error });
      return;
    }
    updates.priority_order = priorityCheck.value;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'is_active')) {
    if (typeof body.is_active !== 'boolean') {
      res.status(400).json({ error: 'Active status must be a boolean.' });
      return;
    }
    updates.is_active = body.is_active;
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: 'No valid contact fields were provided to update.' });
    return;
  }

  const { data: updated, error: updateError } = await auth.supabase
    .from('emergency_contacts')
    .update(updates)
    .eq('id', contactId)
    .eq('user_id', auth.user.id)
    .select(CONTACT_SELECT_COLUMNS)
    .maybeSingle();

  if (updateError) {
    if (updateError.code === '23505') {
      res.status(409).json({
        error: `Priority position ${updates.priority_order ?? ''} is already assigned to another contact.`,
        code: 'DUPLICATE_PRIORITY_ORDER',
      });
      return;
    }
    res.status(500).json({ error: 'Unable to update emergency contact.' });
    return;
  }

  if (!updated) {
    res.status(404).json({
      error: 'Emergency contact not found or you do not have access to modify it.',
    });
    return;
  }

  res.json({ contact: updated });
});

/**
 * DELETE /api/contacts/:id
 * Deletes an emergency contact belonging to the authenticated user.
 * Cascading foreign-key deletion removes associated simulated notifications.
 */
router.delete('/:id', async (req: AuthenticatedRequest, res) => {
  const auth = req.auth;
  if (!auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const contactId = req.params.id;
  if (!UUID_REGEX.test(contactId)) {
    res.status(400).json({ error: 'Invalid emergency contact identifier.' });
    return;
  }

  const { data: deleted, error } = await auth.supabase
    .from('emergency_contacts')
    .delete()
    .eq('id', contactId)
    .eq('user_id', auth.user.id)
    .select('id')
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: 'Unable to delete emergency contact.' });
    return;
  }

  if (!deleted) {
    res.status(404).json({
      error: 'Emergency contact not found or you do not have access to delete it.',
    });
    return;
  }

  res.json({ deletedId: deleted.id });
});

export default router;
