import {
  SAVED_PROMPT_CATEGORIES,
  type SavedPromptCategory,
  type SavedPromptInput,
} from '../../types/safestride.js';

export const MAX_SAVED_PROMPT_LENGTH = 1200;
export const MAX_SAVED_PROMPT_TITLE_LENGTH = 120;
export const MAX_SAVED_PROMPT_SEARCH_LENGTH = 120;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const CATEGORY_SET = new Set<string>(SAVED_PROMPT_CATEGORIES);

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function normalizePromptCategory(
  value: unknown
): { ok: true; value: SavedPromptCategory | null } | { ok: false; error: string } {
  if (value === undefined || value === null || value === '') {
    return { ok: true, value: null };
  }
  if (typeof value !== 'string') {
    return { ok: false, error: 'Category must be one of the supported prompt categories.' };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (!CATEGORY_SET.has(trimmed)) {
    return { ok: false, error: `Unsupported category. Choose one of: ${SAVED_PROMPT_CATEGORIES.join(', ')}.` };
  }
  return { ok: true, value: trimmed as SavedPromptCategory };
}

export function sanitizeSavedPromptSearch(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  // Strip control characters and limit length; avoid raw SQL pattern wildcards
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[%_\\]/g, '')
    .trim()
    .slice(0, MAX_SAVED_PROMPT_SEARCH_LENGTH);
  return cleaned.length > 0 ? cleaned : null;
}

export function validateSavedPromptInput(
  body: unknown,
  options: { partial?: boolean } = {}
):
  | { ok: true; value: Partial<SavedPromptInput> & { prompt_text?: string } }
  | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const record = body as Record<string, unknown>;
  const result: Partial<SavedPromptInput> = {};

  if ('prompt_text' in record || !options.partial) {
    if (typeof record.prompt_text !== 'string') {
      return { ok: false, error: 'Prompt text is required.' };
    }
    const text = record.prompt_text.replace(/\r\n/g, '\n').trim();
    if (!text) {
      return { ok: false, error: 'Prompt text cannot be empty.' };
    }
    if (text.length > MAX_SAVED_PROMPT_LENGTH) {
      return {
        ok: false,
        error: `Prompt text must be ${MAX_SAVED_PROMPT_LENGTH} characters or fewer.`,
      };
    }
    result.prompt_text = text;
  }

  if ('title' in record) {
    if (record.title === null || record.title === '') {
      result.title = null;
    } else if (typeof record.title !== 'string') {
      return { ok: false, error: 'Title must be text.' };
    } else {
      const trimmedTitle = record.title.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
      if (!trimmedTitle) {
        result.title = null;
      } else if (trimmedTitle.length > MAX_SAVED_PROMPT_TITLE_LENGTH) {
        return {
          ok: false,
          error: `Title must be ${MAX_SAVED_PROMPT_TITLE_LENGTH} characters or fewer.`,
        };
      } else {
        result.title = trimmedTitle;
      }
    }
  } else if (!options.partial) {
    result.title = null;
  }

  if ('category' in record) {
    const cat = normalizePromptCategory(record.category);
    if (!cat.ok) return cat;
    result.category = cat.value;
  } else if (!options.partial) {
    result.category = null;
  }

  if (options.partial && Object.keys(result).length === 0) {
    return { ok: false, error: 'Provide at least one field to update.' };
  }

  return { ok: true, value: result };
}

export function mapSavedPromptsDbError(error: { code?: string; message?: string }): {
  status: number;
  message: string;
} {
  const code = error.code ?? '';
  if (code === '42P01' || code === 'PGRST205') {
    return {
      status: 503,
      message:
        'Saved prompts storage is not initialized yet. Please apply the latest database migration.',
    };
  }
  if (code === '23514' || code === '22P02') {
    return { status: 400, message: 'Invalid saved prompt data.' };
  }
  if (code === '42501') {
    return { status: 403, message: 'You do not have permission to modify this saved prompt.' };
  }
  return { status: 500, message: 'Unable to process saved prompt right now.' };
}
