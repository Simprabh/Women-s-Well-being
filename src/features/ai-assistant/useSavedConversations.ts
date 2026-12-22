import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import type { SavedConversationMessage, SavedConversationRecord, SavedConversationSummary } from '../../types/safestride';

export function useSavedConversations() {
  const { session, handleSessionExpired } = useAuth();
  const token = session?.access_token;
  const [items, setItems] = useState<SavedConversationSummary[]>([]);
  const [selected, setSelected] = useState<SavedConversationRecord | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const pending = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    setItems([]);
    setStatus(token ? 'Loading saved conversations…' : 'Sign in to save conversations.');
    if (token) void (async () => {
      try {
        const response = await fetch('/api/saved-conversations', { headers: { Authorization: 'Bearer ' + token }, signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('Unable to load saved conversations.');
        const data = await response.json();
        if (controller.signal.aborted) return;
        setItems(data.items);
        setStatus(data.items.length ? '' : 'No saved conversations yet.');
      } catch {
        if (!controller.signal.aborted) setStatus('Saved conversations temporarily unavailable.');
      }
    })();
    return () => controller.abort();
  }, [token, refresh]);

  useEffect(() => {
    setSelected(null);
    return () => { generation.current++; };
  }, [session?.user.id]);

  async function request(path: string, method: string, body?: unknown) {
    if (!token || pending.current) return null;
    const seq = generation.current;
    pending.current = true;
    setBusy(true);
    setStatus('');
    try {
      const response = await fetch('/api/saved-conversations' + path, {
        method, cache: 'no-store',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      if (seq !== generation.current) return null;
      if (response.status === 401) { await handleSessionExpired(); return null; }
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'The conversation could not be processed.');
      return result;
    } catch (e) {
      if (seq === generation.current) setStatus(e instanceof Error ? e.message : 'Connection issue.');
      return null;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function save(title: string, messages: SavedConversationMessage[]) {
    const data = await request('', 'POST', { title, messages });
    if (!data?.item) return false;
    setRefresh(n => n + 1);
    return true;
  }
  async function open(id: string) {
    setSelected(null);
    const data = await request('/' + encodeURIComponent(id), 'GET');
    if (data?.item) setSelected(data.item);
  }
  async function remove(id: string) {
    const data = await request('/' + encodeURIComponent(id), 'DELETE');
    if (data?.deleted) {
      setSelected(null);
      setRefresh(n => n + 1);
    }
  }
  return { items, selected, status, busy, save, open, remove };
}
