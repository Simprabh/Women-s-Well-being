// Run with: node --test
// Tests for modules 2 to 6 (content.js, modules.js) and account-store.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

// Loads content.js and modules.js as the browser does (shared globals), without a page.
function load() {
  const context = { console, RegExp };
  vm.createContext(context);
  for (const file of ['content.js', 'modules.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), context);
  }
  return (code) => vm.runInContext(code, context);
}

const run = load();
const helplines = run('HELPLINES');
// JSON round trip: values from the sandbox are turned into normal objects for comparing.
const reply = (question, country) => JSON.parse(run(`JSON.stringify(assistantReply(${JSON.stringify(question)}, ${JSON.stringify(country)}))`));

test('every help line has a known country and topic and a number that can be dialled', () => {
  const categories = run('SUPPORT_CATEGORIES');
  const countries = run('COUNTRIES');
  for (const line of helplines) {
    assert.ok(countries[line.country], `${line.name}: unknown country`);
    assert.ok(categories[line.category], `${line.name}: unknown topic`);
    assert.match(run(`telLink(${JSON.stringify(line.number)})`), /^tel:\d{3,11}$/, line.name);
  }
  for (const code of Object.keys(countries)) {
    assert.ok(helplines.some((h) => h.country === code && h.number === '112'), `${code} needs 112`);
  }
});

test('course ids are unique and safe to use as Firestore document ids', () => {
  const ids = run('COURSES').map((c) => c.id);
  assert.strictEqual(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z0-9-]+$/);
});

test('every page in the tabs exists in index.html', () => {
  for (const page of run('PAGES')) {
    assert.ok(html.includes(`id="page-${page}"`), page);
    assert.ok(html.includes(`data-page="${page}"`), page);
  }
});

test('self-harm words get crisis numbers first', () => {
  const answer = reply('I want to kill myself', 'DE');
  assert.strictEqual(answer.urgent, true);
  const numbers = answer.numbers.map((n) => n.number);
  assert.ok(numbers.includes('0800 111 0 111'));
  assert.ok(numbers.includes('112'));
});

test('danger words get emergency and violence numbers for the chosen country', () => {
  const de = reply('My partner hits me and I am scared', 'DE');
  assert.strictEqual(de.urgent, true);
  assert.deepStrictEqual(de.numbers.map((n) => n.number), ['112', '110', '116 016']);
  const india = reply('someone is following me', 'IN');
  assert.ok(india.numbers.some((n) => n.number === '181'));
});

test('topic questions point to the right tab', () => {
  assert.strictEqual(reply('How do I stay safe on a night bus?').page, 'safety');
  assert.strictEqual(reply('Is period pain normal?').page, 'health');
  assert.strictEqual(reply('How do I make a safety plan?').page, 'learn');
  assert.strictEqual(reply('Where is a women\'s shelter?').page, 'support');
  assert.strictEqual(reply('How do I add a contact?').page, 'sos');
});

test('unknown questions get a polite fallback, not a wrong match', () => {
  const answer = reply('Can you explain the weather?');
  assert.strictEqual(answer.page, null);
  assert.strictEqual(answer.urgent, false);
  assert.match(answer.text, /simple helper/);
  assert.match(reply('   ').text, /type a question/);
});

function fakeSdk() {
  const calls = [];
  const sdk = {
    calls,
    doc: (db, ...parts) => parts.join('/'),
    collection: (db, ...parts) => parts.join('/'),
    setDoc: async (ref, data) => calls.push(['set', ref, data]),
    deleteDoc: async (ref) => calls.push(['delete', ref]),
    addDoc: async (ref, data) => calls.push(['add', ref, data]),
    getDocs: async (ref) => {
      calls.push(['get', ref]);
      return { docs: [{ id: 'safety-plan', data: () => ({ done: true }) }, { id: 'old', data: () => ({ done: false }) }] };
    },
  };
  return sdk;
}

test('course progress is stored at users/{uid}/courseProgress', async () => {
  const { createProgressStore } = await import(pathToFileURL(path.join(__dirname, 'account-store.js')));
  const sdk = fakeSdk();
  const store = createProgressStore(sdk, {}, 'u1');
  assert.deepStrictEqual([...(await store.load())], ['safety-plan']);
  await store.setDone('digital-safety', true);
  await store.setDone('digital-safety', false);
  assert.strictEqual(sdk.calls[0][1], 'users/u1/courseProgress');
  assert.strictEqual(sdk.calls[1][1], 'users/u1/courseProgress/digital-safety');
  assert.strictEqual(sdk.calls[1][2].done, true);
  assert.deepStrictEqual(sdk.calls[2], ['delete', 'users/u1/courseProgress/digital-safety']);
});

test('an SOS alert stores counts and a status, but never the location', async () => {
  const { createAlertLog } = await import(pathToFileURL(path.join(__dirname, 'account-store.js')));
  const sdk = fakeSdk();
  await createAlertLog(sdk, {}, 'u1').add({ contactCount: 2, hasLocation: true });
  const [kind, ref, data] = sdk.calls[0];
  assert.strictEqual(kind, 'add');
  assert.strictEqual(ref, 'users/u1/sosAlerts');
  assert.deepStrictEqual(Object.keys(data).sort(), ['contactCount', 'createdAt', 'hasLocation', 'status']);
  assert.strictEqual(data.status, 'message_opened');
});

test('a slow server makes progress saving fail with a timeout', async () => {
  const { createProgressStore } = await import(pathToFileURL(path.join(__dirname, 'account-store.js')));
  const sdk = { ...fakeSdk(), setDoc: () => new Promise(() => {}), doc: () => 'x' };
  await assert.rejects(createProgressStore(sdk, {}, 'u1', 20).setDone('a', true), { code: 'timeout' });
});

test('nearby links search "near me" and send no location from the app', () => {
  const url = run('nearbyLink("police station")');
  assert.strictEqual(url, 'https://www.google.com/maps/search/?api=1&query=police%20station%20near%20me');
  assert.ok(html.includes('id="quick-exit"'));
  assert.ok(html.includes('id="nearby-list"'));
});

test('the "I\'m safe" check-in goes to every contact with a fixed message', () => {
  const link = run('checkinLink([{ phone: "+491701234567" }, { phone: "+491707654321" }])');
  assert.match(link, /^sms:\+491701234567,\+491707654321&body=/);
  assert.match(decodeURIComponent(link.split('body=')[1]), /I'm safe/);
  for (const id of ['dash', 'stat-contacts', 'stat-courses', 'checkin']) assert.ok(html.includes(`id="${id}"`), id);
});

test('nearby places are parsed, filtered and sorted by distance', () => {
  const data = { elements: [
    { type: 'node', lat: 49.41, lon: 8.70, tags: { amenity: 'pharmacy', name: 'Far pharmacy' } },
    { type: 'way', center: { lat: 49.4012, lon: 8.6801 }, tags: { amenity: 'hospital', name: 'Near hospital' } },
    { type: 'node', lat: 49.402, lon: 8.681, tags: { amenity: 'police' } },
    { type: 'node', lat: 49.4, lon: 8.68, tags: { amenity: 'cafe', name: 'Not help' } },
    { type: 'node', tags: { amenity: 'police' } },
  ] };
  const places = JSON.parse(run(`JSON.stringify(parsePlaces(${JSON.stringify(data)}, 49.4, 8.68))`));
  assert.deepStrictEqual(places.map((p) => p.name), ['Near hospital', 'Police', 'Far pharmacy']);
  assert.ok(places[0].km < places[1].km && places[1].km < places[2].km);
});

test('distances and clock times are shown in a readable way', () => {
  assert.ok(Math.abs(run('distanceKm(49.3988, 8.6724, 49.4875, 8.4660)') - 17.5) < 0.5); // Heidelberg to Mannheim
  assert.strictEqual(run('formatDistance(0.43)'), '430 m');
  assert.strictEqual(run('formatDistance(2.345)'), '2.3 km');
  assert.strictEqual(run('formatClock(75)'), '1:15');
  assert.strictEqual(run('formatClock(900)'), '15:00');
  assert.strictEqual(run('formatClock(-3)'), '0:00');
  assert.match(run('overpassQuery(49.4, 8.68)'), /around:3000,49\.40000,8\.68000/);
});

test('the Tools page has the safe walk timer and the fake call', () => {
  for (const id of ['page-tools', 'walk-start', 'walk-done', 'walk-ok', 'walk-sos', 'fake-start', 'fake-screen', 'theme-toggle', 'map-button']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.strictEqual(reply('Can you give me a fake call?').page, 'tools');
});
