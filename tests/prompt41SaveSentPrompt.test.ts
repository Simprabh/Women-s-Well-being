import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ui = readFileSync(new URL('../src/features/ai-assistant/AiAssistantPage.tsx', import.meta.url), 'utf8');

test('Past user questions and unsent drafts can both open the same explicit save drawer', () => {
  assert.match(ui, /turn\.role === 'user' && \([\s\S]*?handleOpenSaveDialog\(turn\.content, 'sent'\)/);
  assert.match(ui, /handleOpenSaveDialog\(input, 'draft'\)/);
  assert.match(ui, /setSavePromptText\(text\)/);
  assert.match(ui, /value=\{savePromptText\}/);
});

test('Saved question uses the reviewed snapshot, never the changing chat input or an AI request', () => {
  const confirm = ui.slice(ui.indexOf('const handleConfirmSavePrompt ='), ui.indexOf('// Explicit reuse:'));
  assert.match(confirm, /const text = savePromptText\.trim\(\)/);
  assert.match(confirm, /fetch\('\/api\/saved-prompts'/);
  assert.match(confirm, /prompt_text: text/);
  assert.match(confirm, /setSavedRefreshSignal/);
  assert.doesNotMatch(confirm, /input\.trim\(|submitQuestion\(|\/api\/assistant\/chat/);
  assert.match(confirm, /saveInFlightRef\.current/);
});
