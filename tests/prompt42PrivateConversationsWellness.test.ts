import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateConversation } from '../src/server/lib/savedConversationsValidation.ts';
import { computePcosAnalytics, validateCreatePcosLogBody } from '../src/server/lib/analyticsValidation.ts';

const question = { role: 'user', content: 'First question', timestamp: '10:00', topic: 'Safety Guidance', label: 'You', citations: [] };
const answer = { role: 'assistant', content: 'First answer\n\nFull explanation.', timestamp: '10:01', topic: 'Safety Guidance', label: 'AI Response', citations: [{ title: 'Source', source_name: 'Institution', source_url: 'https://example.org/guide' }] };
test('Conversation snapshot preserves every message in order and original references', () => {
  const messages = [question, answer, { ...question, content: 'Follow-up' }, { ...answer, content: 'Second answer' }];
  const result = validateConversation({ title: 'My chat', messages });
  assert.equal(result.ok, true);
  if (result.ok) assert.deepEqual(result.value.messages, messages);
});
test('Reject unsafe references, invalid roles, missing content and oversize transcripts instead of truncating', () => {
  assert.equal(validateConversation({ title: 'Chat', messages: [{ ...question, role: 'system' }] }).ok, false);
  assert.equal(validateConversation({ title: 'Chat', messages: [{ ...question, content: '' }] }).ok, false);
  assert.equal(validateConversation({ title: 'Chat', messages: [question, {...answer, citations: [{title:'unsafe',source_name:'x',source_url:'javascript:alert(1)'}]}] }).ok, false);
  assert.equal(validateConversation({ title: 'Chat', messages: Array(61).fill(question) }).ok, false);
  assert.equal(validateConversation({ title: 'Chat', messages: Array(20).fill({...question, content: 'x'.repeat(10000)}) }).ok, false);
});
test('Personal analytics excludes synthetic observations; legacy synthetic analytics still excludes personal observations', () => {
  const base = {id:'test', user_id:'owner', log_date:'2026-12-22', cycle_day:null, fatigue_level:null, acne_severity:null, sleep_hours:null, mood_category:null, created_at:'', updated_at:''};
  const rows = [{...base, pain_level:9, is_synthetic_data:true}, {...base, pain_level:2, is_synthetic_data:false}];
  const filters = { startDate:null, endDate:null, limit:120, offset:0 };
  const personal = computePcosAnalytics(rows, filters, { personal:true });
  assert.equal(personal.summary.avgPainLevel, 2);
  assert.equal(personal.policy.isSyntheticOnly, false);
  assert.equal(personal.logs.length, 1);
  assert.equal(personal.logs[0].is_synthetic_data, false);
  const legacy = computePcosAnalytics(rows, filters);
  assert.equal(legacy.summary.avgPainLevel, 9);
  assert.equal(legacy.policy.isSyntheticOnly, true);
});
test('Wellness inputs preserve measured zero, reject empty data and forbid client ownership/source flags', () => {
  const result = validateCreatePcosLogBody({ log_date:'2026-12-22', pain_level:0, consent:true });
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.value.pain_level, 0);
  assert.equal(validateCreatePcosLogBody({ log_date:'2026-12-22', consent:true }).ok, false);
  assert.equal(validateCreatePcosLogBody({ user_id:'other', pain_level:1 }).ok, false);
  assert.equal(validateCreatePcosLogBody({ is_synthetic_data:false, pain_level:1 }).ok, false);
});
test('Both new private stores use RLS; explicit UI save and separate wellness route do not call Gemini', () => {
  const read = (file:string) => readFileSync(new URL('../'+file, import.meta.url), 'utf8');
  const sql = read('database/migrations/010_saved_conversations_and_private_wellness.sql');
  assert.match(sql,/ALTER TABLE public.saved_ai_conversations ENABLE ROW LEVEL SECURITY/);
  assert.match(sql,/ALTER TABLE public.private_wellness_logs ENABLE ROW LEVEL SECURITY/);
  assert.equal((sql.match(/auth.uid\(\) = user_id/g) || []).length,6);
  assert.match(sql,/CHECK \(is_synthetic_data = false\)/);
  assert.doesNotMatch(sql,/ALTER TABLE public.pcos_logs/);
  const chat = read('src/features/ai-assistant/AiAssistantPage.tsx');
  assert.match(chat,/const snapshot = turns.map/);
  assert.match(chat,/savedChats.save\(chatTitle, snapshot\)/);
  assert.match(chat,/Save full chat/);
  assert.doesNotMatch(read('src/server/routes/savedConversations.ts'), /gemini|assistant\/chat/i);
  assert.match(read('server.ts'), /\/api\/pcos\/private-wellness/);
  assert.match(read('src/features/health/HealthPcosPage.tsx'), /wellnessConsent/);
  assert.match(read('src/features/awareness/MyLearningSection.tsx'), /awaiting independent review/);
});
