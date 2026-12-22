import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = (path: string) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Prompt 41: top workspace navigation and contextual feature targets are present', () => {
  const shell = source('src/components/layout/DashboardShell.tsx');
  assert.match(shell, /<header[\s\S]+aria-label="Workspace navigation"/);
  assert.match(shell, /aria-label="Module features"/);
  assert.match(shell, /label: 'Education'/);
  for (const [path, id] of [
    ['src/features/awareness/MyLearningSection.tsx','my-learning'],
    ['src/features/gbv-support/GbvSupportPage.tsx','survivor-checklist'],
    ['src/features/sos/SosPage.tsx','activate-sos'],
  ]) {
    assert.ok(shell.includes(id));
    assert.ok(source(path).includes('id="' + id + '"'));
  }
  const assistant = source('src/features/ai-assistant/AiAssistantPage.tsx');
  assert.match(assistant, /<ModuleSidebar>[\s\S]+sidebarPrompts.map/);
  assert.match(assistant, /handleUseSavedPrompt\(prompt.prompt_text\)/);
});

test('Prompt 41: users cannot start simulated alerts in the ordinary SOS interface', () => {
  const sos = source('src/features/sos/SosPage.tsx');
  assert.doesNotMatch(sos, /handleTriggerDemoSos|setSafetyMode|SOS DEMO/);
  assert.match(sos, /!personalConsentGranted/);
  assert.match(sos, /handleTriggerPersonalSafetySos\(\)/);
  assert.match(sos, /mode="personal_safety"/);
  assert.match(sos, /href="tel:110"/);
});

test('Prompt 41: private checklist requires explicit save and owner policies; lesson completion uses API', () => {
  const plan = source('src/features/gbv-support/GbvSupportPage.tsx');
  assert.match(plan, /action === 'save' && !saveConsent/);
  assert.match(plan, /completed_items: PLAN_ITEMS.flatMap/);
  assert.match(plan, /Delete saved checklist/);
  assert.doesNotMatch(plan, /localStorage\.setItem/);
  const sql = source('database/migrations/009_private_survivor_checklists.sql');
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /REVOKE ALL[\s\S]+PUBLIC, anon, authenticated/);
  assert.equal((sql.match(/CREATE POLICY/g) || []).length, 4);
  assert.equal((sql.match(/\(SELECT auth.uid\(\)\) = user_id/g) || []).length, 5);
  assert.match(sql, /completed_items <@ ARRAY\[0,1,2,3\]/);
  const learning = source('src/features/awareness/MyLearningSection.tsx');
  assert.match(learning, /Mark as Complete & Save/);
  assert.match(learning, /api\/learning\/progress\/complete/);
  assert.match(learning, /Saved learning progress/);
});
