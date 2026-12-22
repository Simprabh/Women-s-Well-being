import { useState } from 'react';
import type { SavedConversationRecord } from '../../types/safestride';

export function SavedConversationsPanel({ conversation, busy, status, onDelete }: {
  conversation: SavedConversationRecord | null;
  busy: boolean;
  status: string;
  onDelete: (id: string) => void;
}) {
  const safeText = (value: unknown) => typeof value === 'string' ? value : '';
  const [confirmId, setConfirmId] = useState<string | null>(null);
  if (!conversation) return <div className="rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] bg-white dark:bg-[#23183A] p-6 text-sm">{busy ? 'Opening conversation…' : status || 'Select a saved conversation from the left to read it again.'}</div>;
  return <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold">{conversation.title}</h2>
        <p className="text-xs opacity-70">Saved {new Date(conversation.created_at).toLocaleString()} · Read-only conversation</p>
      </div>
      {confirmId === conversation.id ? <div className="flex flex-wrap gap-2 items-center text-sm">
        <span>Permanently delete this saved chat?</span>
        <button type="button" disabled={busy} onClick={() => onDelete(conversation.id)} className="rounded-lg bg-red-700 text-white px-3 py-2">Delete</button>
        <button type="button" disabled={busy} onClick={() => setConfirmId(null)} className="rounded-lg border px-3 py-2">Cancel</button>
      </div> : <button type="button" disabled={busy} onClick={() => setConfirmId(conversation.id)} className="rounded-lg border border-[#C4B5FD] dark:border-[#4C3A75] px-3 py-2 text-sm">Delete saved chat</button>}
    </div>
    {status && <p role="status" className="text-sm">{status}</p>}
    {conversation.messages.map((message, index) => {
      // Direct database access cannot turn strings into executable markup or unsafe links.
      if (!message || typeof message.content !== 'string') return null;
      return <article key={index} className={`rounded-xl px-4 py-3 max-w-3xl space-y-2 ${message.role === 'user' ? 'ml-auto bg-[#6D28D9] text-white' : 'bg-[#F5F3FF] dark:bg-[#2A1D42]'}`}>
        <p className="text-xs font-semibold">{safeText(message.label) || (message.role === 'user' ? 'You' : 'SafeStride')} · {safeText(message.topic)} · {safeText(message.timestamp)}</p>
        {safeText(message.notice) && <p className="text-xs">{safeText(message.notice)}</p>}
        <p className="whitespace-pre-wrap break-words leading-relaxed text-sm">{message.content}</p>
        {Array.isArray(message.citations) && message.citations.map((citation, i) => {
          if (!citation || typeof citation !== 'object') return null;
          let href: string | null = null;
          try { const u = new URL(citation.source_url); if (u.protocol === 'https:' && !u.username && !u.password) href = u.toString(); } catch { /* no link */ }
          return <div key={i} className="text-xs break-words">
            {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="underline">{safeText(citation.title)}</a> : <span>{safeText(citation.title)}</span>} · {safeText(citation.source_name)}
          </div>;
        })}
      </article>;
    })}
    <p className="text-xs opacity-80">These are saved original replies, not a fresh AI response. Educational information may change.</p>
  </section>;
}
