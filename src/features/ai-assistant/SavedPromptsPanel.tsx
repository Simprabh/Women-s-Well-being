import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Edit3,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import {
  SAVED_PROMPT_CATEGORIES,
  type SavedPromptCategory,
  type SavedPromptRecord,
  type SavedPromptsListResponse,
} from '../../types/safestride';

const MAX_PROMPT_CHARS = 1200;
const MAX_TITLE_CHARS = 120;

interface SavedPromptsPanelProps {
  onUsePrompt: (promptText: string) => void;
  refreshSignal?: number;
  onChanged?: () => void;
}

export function SavedPromptsPanel({
  onUsePrompt,
  refreshSignal = 0,
  onChanged,
}: SavedPromptsPanelProps) {
  const { session, handleSessionExpired } = useAuth();
  const [items, setItems] = useState<SavedPromptRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<SavedPromptCategory | 'All'>('All');

  // Create form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPromptText, setNewPromptText] = useState('');
  const [newCategory, setNewCategory] = useState<SavedPromptCategory | ''>('');
  const [savingNew, setSavingNew] = useState(false);

  // Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPromptText, setEditPromptText] = useState('');
  const [editCategory, setEditCategory] = useState<SavedPromptCategory | ''>('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadPrompts = useCallback(async () => {
    if (!session?.access_token) {
      setItems([]);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (selectedCategory !== 'All') params.set('category', selectedCategory);
      const qs = params.toString();

      const res = await fetch(`/api/saved-prompts${qs ? `?${qs}` : ''}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }

      const payload = (await res.json().catch(() => null)) as
        | SavedPromptsListResponse
        | { error?: string }
        | null;

      if (!res.ok || !payload || !('items' in payload)) {
        setErrorMsg(
          (payload as { error?: string } | null)?.error ||
            'Unable to load your saved prompts right now.'
        );
        return;
      }

      setItems(payload.items);
    } catch {
      setErrorMsg('Connection issue while loading saved prompts.');
    } finally {
      setLoading(false);
    }
  }, [handleSessionExpired, searchQuery, selectedCategory, session?.access_token]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPrompts();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadPrompts, refreshSignal]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!session?.access_token || !newPromptText.trim()) return;
    setSavingNew(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/saved-prompts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          title: newTitle.trim() || null,
          prompt_text: newPromptText.trim(),
          category: newCategory || null,
        }),
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setErrorMsg(data?.error || 'Could not save prompt.');
        return;
      }
      setNewTitle('');
      setNewPromptText('');
      setNewCategory('');
      setShowCreateForm(false);
      setSuccessMsg('Prompt saved to your private library.');
      await loadPrompts();
      onChanged?.();
    } catch {
      setErrorMsg('Connection issue while saving your prompt.');
    } finally {
      setSavingNew(false);
    }
  };

  const startEdit = (prompt: SavedPromptRecord) => {
    setEditingId(prompt.id);
    setEditTitle(prompt.title ?? '');
    setEditPromptText(prompt.prompt_text);
    setEditCategory(prompt.category ?? '');
    setConfirmDeleteId(null);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!session?.access_token || !editingId || !editPromptText.trim()) return;
    setSavingEdit(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/saved-prompts/${editingId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          title: editTitle.trim() || null,
          prompt_text: editPromptText.trim(),
          category: editCategory || null,
        }),
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setErrorMsg(data?.error || 'Could not update saved prompt.');
        return;
      }
      setEditingId(null);
      setSuccessMsg('Saved prompt updated.');
      await loadPrompts();
      onChanged?.();
    } catch {
      setErrorMsg('Connection issue while updating your prompt.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!session?.access_token) return;
    setDeletingId(id);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/saved-prompts/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setErrorMsg(data?.error || 'Could not delete saved prompt.');
        return;
      }
      setConfirmDeleteId(null);
      setSuccessMsg('Saved prompt deleted.');
      await loadPrompts();
      onChanged?.();
    } catch {
      setErrorMsg('Connection issue while deleting your prompt.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <NoticeBanner title="Private Saved Prompts Library">
        Prompts are saved only when you explicitly choose to save them. Conversations are
        never stored automatically. <strong>Avoid saving personal names, phone numbers,
        addresses, or private medical details.</strong> Reusing a saved prompt places it
        in your message box so you can review or edit it before sending.
      </NoticeBanner>

      {/* Toolbar: Search, Category Filters, New Prompt Button */}
      <section className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#A799CC]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved prompts by title, text, or category..."
              aria-label="Search saved prompts"
              className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl border border-[#C4B5FD] dark:border-[#5B4689] bg-white dark:bg-[#19112A] text-sm text-[#1E293B] dark:text-[#F5F3FF] placeholder:text-[#64748B] dark:placeholder:text-[#A799CC] focus:border-[#6D28D9] dark:focus:border-[#A78BFA] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setShowCreateForm((prev) => !prev);
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            {showCreateForm ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Close Form</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>New Saved Prompt</span>
              </>
            )}
          </button>
        </div>

        {/* Category Filter Strip */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter saved prompts by category"
        >
          {(['All', ...SAVED_PROMPT_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#581845] dark:bg-[#6D28D9] text-white'
                    : 'bg-[#F5F3FF] dark:bg-[#19112A] border border-[#DDD6FE] dark:border-[#4C3A75] text-[#475569] dark:text-[#D8CCF5] hover:text-[#1E293B] dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* New Prompt Form */}
        {showCreateForm && (
          <form
            onSubmit={handleCreate}
            className="pt-4 border-t border-[#DDD6FE] dark:border-[#4C3A75] space-y-3"
          >
            <h2 className="text-sm font-bold text-[#1E293B] dark:text-white">
              Save a Reusable Prompt
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="new-saved-prompt-title"
                  className="text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF]"
                >
                  Title (optional)
                </label>
                <input
                  id="new-saved-prompt-title"
                  type="text"
                  maxLength={MAX_TITLE_CHARS}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Evening commute checklist"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#C4B5FD] dark:border-[#5B4689] bg-white dark:bg-[#19112A] text-sm text-[#1E293B] dark:text-[#F5F3FF]"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="new-saved-prompt-category"
                  className="text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF]"
                >
                  Category (optional)
                </label>
                <select
                  id="new-saved-prompt-category"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as SavedPromptCategory | '')}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#C4B5FD] dark:border-[#5B4689] bg-white dark:bg-[#19112A] text-sm text-[#1E293B] dark:text-[#F5F3FF]"
                >
                  <option value="">No category</option>
                  {SAVED_PROMPT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-saved-prompt-text"
                className="text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Prompt Text *
              </label>
              <textarea
                id="new-saved-prompt-text"
                required
                rows={3}
                maxLength={MAX_PROMPT_CHARS}
                value={newPromptText}
                onChange={(e) => setNewPromptText(e.target.value)}
                placeholder="Write a general safety, health literacy, or wellbeing question to reuse later..."
                className="w-full px-3 py-2 rounded-xl border border-[#C4B5FD] dark:border-[#5B4689] bg-white dark:bg-[#19112A] text-sm text-[#1E293B] dark:text-[#F5F3FF]"
              />
              <p className="text-[11px] text-[#64748B] dark:text-[#D8CCF5] text-right tabular-nums">
                {newPromptText.length}/{MAX_PROMPT_CHARS} chars
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] text-xs font-semibold text-[#475569] dark:text-[#D8CCF5] hover:bg-[#F5F3FF] dark:hover:bg-[#312250] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingNew || !newPromptText.trim()}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {savingNew ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bookmark className="w-3.5 h-3.5" />}
                <span>{savingNew ? 'Saving...' : 'Save Prompt'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Feedback Messages */}
      {successMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-[#15803D] dark:text-emerald-300 flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-1.5">
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            {successMsg}
          </span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/45 px-4 py-2.5 text-xs font-medium text-[#DC2626] dark:text-red-300 flex items-center justify-between gap-2"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* List States */}
      {loading ? (
        <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-8 flex items-center justify-center gap-2 text-sm text-[#6D28D9] dark:text-[#C4B5FD]">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          <span>Loading your saved prompts...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-8 text-center space-y-2 shadow-xs">
          <Bookmark
            className="w-7 h-7 mx-auto text-[#6D28D9] dark:text-[#A78BFA]"
            aria-hidden="true"
          />
          <h3 className="text-base font-bold text-[#1E293B] dark:text-white">
            {searchQuery || selectedCategory !== 'All'
              ? 'No saved prompts match your filter'
              : 'Your saved prompt library is empty'}
          </h3>
          <p className="text-sm text-[#475569] dark:text-[#D8CCF5] max-w-md mx-auto">
            {searchQuery || selectedCategory !== 'All'
              ? 'Try clearing your search text or selecting All categories.'
              : 'Use the Save Prompt button beside the chat message box or click New Saved Prompt above to build a reusable collection.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {items.map((item) => {
            const isEditing = editingId === item.id;
            const isConfirmingDelete = confirmDeleteId === item.id;

            return (
              <article
                key={item.id}
                className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-5 space-y-3 shadow-xs"
              >
                {isEditing ? (
                  <form onSubmit={handleSaveEdit} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        maxLength={MAX_TITLE_CHARS}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Title (optional)"
                        aria-label="Edit prompt title"
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#C4B5FD] dark:border-[#5B4689] bg-white dark:bg-[#19112A] text-sm text-[#1E293B] dark:text-[#F5F3FF]"
                      />
                      <select
                        value={editCategory}
                        onChange={(e) =>
                          setEditCategory(e.target.value as SavedPromptCategory | '')
                        }
                        aria-label="Edit prompt category"
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#C4B5FD] dark:border-[#5B4689] bg-white dark:bg-[#19112A] text-sm text-[#1E293B] dark:text-[#F5F3FF]"
                      >
                        <option value="">No category</option>
                        {SAVED_PROMPT_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      required
                      rows={3}
                      maxLength={MAX_PROMPT_CHARS}
                      value={editPromptText}
                      onChange={(e) => setEditPromptText(e.target.value)}
                      aria-label="Edit prompt text"
                      className="w-full px-3 py-2 rounded-xl border border-[#C4B5FD] dark:border-[#5B4689] bg-white dark:bg-[#19112A] text-sm text-[#1E293B] dark:text-[#F5F3FF]"
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] text-xs font-semibold text-[#475569] dark:text-[#D8CCF5] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingEdit || !editPromptText.trim()}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {savingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                        <span>Save Changes</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <h3 className="text-base font-bold text-[#1E293B] dark:text-white truncate">
                            {item.title || 'Untitled Prompt'}
                          </h3>
                          {item.category && (
                            <span className="font-semibold text-[#581845] dark:text-[#F9A8D4]">
                              · {item.category}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B] dark:text-[#A799CC] tabular-nums">
                          Updated {new Date(item.updated_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-[#334155] dark:text-[#F5F3FF] leading-relaxed whitespace-pre-wrap rounded-xl bg-[#F5F3FF] dark:bg-[#19112A] border border-[#DDD6FE] dark:border-[#3B2B5E] px-4 py-3">
                      {item.prompt_text}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onUsePrompt(item.prompt_text)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Use Prompt</span>
                      </button>

                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[#DC2626] dark:text-red-300">
                            Delete this prompt?
                          </span>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => void handleDelete(item.id)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            {deletingId === item.id ? 'Deleting...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#C4B5FD] dark:border-[#4C3A75] text-xs font-semibold text-[#475569] dark:text-[#D8CCF5] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF] hover:bg-[#F5F3FF] dark:hover:bg-[#312250] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-300 dark:border-red-800 text-xs font-semibold text-[#DC2626] dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
