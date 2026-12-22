import type { SavedConversationMessage } from '../../types/safestride.js';

export function validateConversation(raw: unknown):
  | { ok: true; value: { title: string; messages: SavedConversationMessage[] } }
  | { ok: false; error: string } {
  const fail = (error: string) => ({ ok: false as const, error });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fail('Invalid conversation.');
  const body = raw as Record<string, unknown>;
  if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 120) {
    return fail('Choose a title of 1–120 characters.');
  }
  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 60) {
    return fail('A saved conversation must contain 1–60 messages. No messages have been discarded.');
  }
  const messages: SavedConversationMessage[] = [];
  for (const rawMessage of body.messages) {
    if (!rawMessage || typeof rawMessage !== 'object' || Array.isArray(rawMessage)) return fail('Invalid message.');
    const m = rawMessage as Record<string, unknown>;
    if ((m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string' ||
      !m.content.trim() || m.content.length > 20000 || typeof m.timestamp !== 'string' || m.timestamp.length > 80 ||
      typeof m.topic !== 'string' || m.topic.length > 80 || typeof m.label !== 'string' || m.label.length > 120) {
      return fail('A message is invalid or exceeds the supported size; the conversation was not saved.');
    }
    const citations: SavedConversationMessage['citations'] = [];
    if (!Array.isArray(m.citations) || m.citations.length > 20) return fail('Invalid references.');
    for (const rawCitation of m.citations) {
      if (!rawCitation || typeof rawCitation !== 'object') return fail('Invalid reference.');
      const c = rawCitation as Record<string, unknown>;
      if (typeof c.title !== 'string' || c.title.length > 500 || typeof c.source_name !== 'string' ||
        c.source_name.length > 500 || typeof c.source_url !== 'string' || c.source_url.length > 2048) return fail('Invalid reference.');
      try {
        const url = new URL(c.source_url);
        if (url.protocol !== 'https:' || url.username || url.password) return fail('Invalid reference address.');
      } catch { return fail('Invalid reference address.'); }
      citations.push({ title: c.title, source_name: c.source_name, source_url: c.source_url });
    }
    if (m.notice !== undefined && (typeof m.notice !== 'string' || m.notice.length > 2000)) return fail('Invalid message notice.');
    messages.push({ role: m.role, content: m.content, timestamp: m.timestamp, topic: m.topic, label: m.label, citations, ...(typeof m.notice === 'string' ? { notice: m.notice } : {}) });
  }
  if (!messages.some(m => m.role === 'user')) return fail('A conversation needs at least one question.');
  if (Buffer.byteLength(JSON.stringify(messages), 'utf8') > 160000) return fail('The chat is too large to save in full. Nothing was truncated.');
  return { ok: true, value: { title: body.title.trim(), messages } };
}
