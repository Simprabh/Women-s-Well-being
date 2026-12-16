// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

// A stand-in for a DOM element that remembers what the app sets on it.
function fakeElement() {
  return {
    value: '', textContent: '', hidden: false, disabled: false, children: [], handlers: {},
    addEventListener(type, handler) { this.handlers[type] = handler; },
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; },
    setAttribute() {},
    focus() {},
    reset() {},
  };
}

// A stand-in for the Firestore contact store. Set "fail" to make calls fail.
function fakeStore(initial = []) {
  const saved = new Map(initial.map((c) => [c.id, c]));
  const store = {
    saved,
    fail: null,
    check() { if (store.fail) throw Object.assign(new Error('failed'), { code: store.fail }); },
    async load() { store.check(); return [...saved.values()]; },
    async save(c) { store.check(); saved.set(c.id, c); },
    async remove(id) { store.check(); saved.delete(id); },
    async saveMany(list) { store.check(); for (const c of list) saved.set(c.id, c); },
  };
  return store;
}

function loadApp(localContacts) {
  const local = new Map();
  if (localContacts !== undefined) local.set('sos.contacts', localContacts);
  const elements = new Map();
  const element = (id) => {
    assert.ok(html.includes(`id="${id}"`), `index.html has no element with id "${id}"`);
    if (!elements.has(id)) elements.set(id, fakeElement());
    return elements.get(id);
  };
  // reset() on the contact form empties its fields, as in a browser.
  element('contact-form').reset = () => { element('name').value = ''; element('phone').value = ''; };
  const context = {
    document: { getElementById: element, createElement: fakeElement },
    localStorage: {
      getItem: (k) => (local.has(k) ? local.get(k) : null),
      setItem: (k, v) => local.set(k, v),
      removeItem: (k) => local.delete(k),
    },
    navigator: { onLine: true },
    window: {},
    confirm: () => true,
    console,
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'), context);
  const run = (code) => vm.runInContext(code, context);
  return {
    run,
    element,
    local,
    context,
    contacts: () => JSON.parse(run('JSON.stringify(contacts)')),
    login: (store) => context.setContactStore(store),
    submit(name, phone) {
      element('name').value = name;
      element('phone').value = phone;
      return run('submitContact()');
    },
  };
}

const anna = { id: 'a', name: 'Anna', phone: '+491701234567', createdAt: 1 };

test('cleanPhone strips spaces and punctuation', () => {
  const { run } = loadApp();
  assert.strictEqual(run('cleanPhone("+49 170 123-4567")'), '+491701234567');
  assert.strictEqual(run('cleanPhone("+1 (555) 123.4567")'), '+15551234567');
});

test('checkContact accepts valid and rejects bad input', () => {
  const { run } = loadApp();
  assert.strictEqual(run('checkContact("Anna", "+49 170 1234567")'), '');
  assert.match(run('checkContact("", "+491701234567")'), /enter a name/);
  assert.match(run('checkContact("Anna", "0170 1234567")'), /country code/);
  assert.match(run('checkContact("Anna", "+49 (0)170 1234567")'), /\(0\)/);
  assert.match(run('checkContact("Anna", "+12345")'), /country code/);
});

test('checkContact rejects duplicates but allows editing the same contact', async () => {
  const app = loadApp();
  await app.login(fakeStore([anna]));
  assert.match(app.run('checkContact("Bob", "+49 170 1234567")'), /already in your contacts/);
  app.run('editingId = "a"');
  assert.strictEqual(app.run('checkContact("Anna", "+49 170 1234567")'), '');
});

test('add, edit and delete are saved to the store', async () => {
  const app = loadApp();
  const store = fakeStore();
  await app.login(store);

  await app.submit('Anna', '+49 170 1234567');
  const [added] = [...store.saved.values()];
  assert.strictEqual(added.phone, '+491701234567');
  assert.strictEqual(app.element('name').value, '');

  app.run('startEdit(contacts[0])');
  await app.submit('Anne', '+49 170 1234567');
  assert.strictEqual(store.saved.size, 1);
  assert.strictEqual(store.saved.get(added.id).name, 'Anne');
  assert.strictEqual(store.saved.get(added.id).createdAt, added.createdAt);

  await app.run('deleteContact(contacts[0])');
  assert.strictEqual(store.saved.size, 0);
  assert.deepStrictEqual(app.contacts(), []);
});

test('a failed save shows a message, keeps the text and can be retried', async () => {
  const app = loadApp();
  const store = fakeStore();
  await app.login(store);

  store.fail = 'timeout';
  await app.submit('Anna', '+49 170 1234567');
  assert.match(app.element('error').textContent, /Could not confirm/);
  assert.strictEqual(app.element('name').value, 'Anna');
  assert.strictEqual(app.element('save').disabled, false);
  assert.deepStrictEqual(app.contacts(), []);

  const firstId = app.run('pendingId');
  store.fail = null;
  await app.submit('Anna', '+49 170 1234567');
  assert.deepStrictEqual([...store.saved.keys()], [firstId]);
});

test('without internet nothing is sent and the message says so', async () => {
  const app = loadApp();
  const store = fakeStore([anna]);
  await app.login(store);
  app.context.navigator.onLine = false;

  await app.submit('Bob', '+49 170 7654321');
  assert.match(app.element('error').textContent, /no internet/);
  await app.run('deleteContact(contacts[0])');
  assert.match(app.element('list-error').textContent, /delete Anna.*no internet/);
  assert.strictEqual(store.saved.size, 1);
  assert.strictEqual(app.contacts().length, 1);
});

test('a failed load is not shown as "no contacts" and can be retried', async () => {
  const app = loadApp();
  const store = fakeStore([anna]);
  store.fail = 'unavailable';
  await app.login(store);

  assert.match(app.element('list-error').textContent, /load your contacts/);
  assert.strictEqual(app.element('empty').hidden, true);
  assert.strictEqual(app.element('contacts-retry').hidden, false);
  assert.strictEqual(app.element('save').disabled, true);
  app.run('startSos()');
  assert.match(app.element('sos-note').textContent, /could not be loaded/);

  store.fail = null;
  await app.run('loadContacts()');
  assert.strictEqual(app.contacts().length, 1);
  assert.strictEqual(app.element('sos-note').textContent, '');
});

test('SOS says contacts are still loading', () => {
  const app = loadApp();
  app.login({ load: () => new Promise(() => {}) });
  app.run('startSos()');
  assert.match(app.element('sos-note').textContent, /still loading/);
});

test('logout clears contacts, and a late load is ignored', async () => {
  const app = loadApp();
  let answer;
  const loading = app.login({ load: () => new Promise((resolve) => { answer = resolve; }) });
  app.login(null);
  answer([anna]);
  await loading;
  assert.deepStrictEqual(app.contacts(), []);
  assert.strictEqual(app.element('contact-list').children.length, 0);
});

const oldContacts = JSON.stringify([
  { id: 'x', name: 'Anna', phone: '+491701234567' },
  { id: 'y', name: 'Bob', phone: '+491707654321' },
]);

test('browser contacts are copied only when asked, without duplicates', async () => {
  const app = loadApp(oldContacts);
  const store = fakeStore([anna]);
  await app.login(store);
  assert.strictEqual(store.saved.size, 1);
  assert.strictEqual(app.element('import-box').hidden, false);

  await app.run('importContacts()');
  assert.deepStrictEqual([...store.saved.values()].map((c) => c.name), ['Anna', 'Bob']);
  assert.strictEqual(app.local.has('sos.contacts'), false);
  assert.strictEqual(app.element('import-box').hidden, true);
});

test('a failed copy keeps the browser contacts', async () => {
  const app = loadApp(oldContacts);
  const store = fakeStore();
  await app.login(store);
  store.fail = 'unavailable';
  await app.run('importContacts()');
  assert.match(app.element('import-note').textContent, /Could not copy/);
  assert.strictEqual(app.local.get('sos.contacts'), oldContacts);
});

test('unreadable browser contacts are left alone', async () => {
  const app = loadApp('{not json');
  await app.login(fakeStore());
  assert.match(app.element('import-note').textContent, /could not be read/);
  assert.strictEqual(app.local.get('sos.contacts'), '{not json');
});

test('the store uses users/{uid}/contacts and gives up after the time limit', async () => {
  const { createContactStore } = await import(pathToFileURL(path.join(__dirname, 'contacts-store.js')));
  const written = [];
  const sdk = {
    doc: (db, ...parts) => parts.join('/'),
    collection: (db, ...parts) => parts.join('/'),
    setDoc: async (ref, data) => written.push([ref, data]),
    deleteDoc: () => new Promise(() => {}),
    getDocs: async (ref) => {
      assert.strictEqual(ref, 'users/u1/contacts');
      return { docs: [{ id: 'b', data: () => ({ createdAt: 2 }) }, { id: 'a', data: () => ({ createdAt: 1 }) }] };
    },
  };
  const store = createContactStore(sdk, {}, 'u1', 20);
  await store.save(anna);
  assert.deepStrictEqual(written, [['users/u1/contacts/a', { name: 'Anna', phone: '+491701234567', createdAt: 1 }]]);
  assert.deepStrictEqual((await store.load()).map((c) => c.id), ['a', 'b']);
  await assert.rejects(store.remove('a'), { code: 'timeout' });
});

test('opening the SOS message records an alert, and a failing record does not break SOS', async () => {
  const app = loadApp();
  await app.login(fakeStore([anna]));
  const logged = [];
  app.context.window.logSosAlert = async (details) => { logged.push(details); throw new Error('offline'); };
  app.element('sos-open').handlers.click();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(logged)), [{ contactCount: 1, hasLocation: false }]);

  app.context.window.logSosAlert = null;
  assert.doesNotThrow(() => app.element('sos-open').handlers.click());
});
