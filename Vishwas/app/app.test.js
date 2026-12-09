// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// A stand-in for any DOM element: accepts any property or method call.
function fakeElement() {
  const target = function () {};
  return new Proxy(target, {
    get: (_, key) => (key === 'value' || key === 'textContent' ? '' : key === 'classList' ? { add() {}, remove() {}, toggle() {} } : fakeElement()),
    set: () => true,
    apply: () => fakeElement(),
  });
}

function loadApp(storedContacts) {
  const store = new Map();
  if (storedContacts !== undefined) store.set('sos.contacts', storedContacts);
  const context = {
    document: { getElementById: () => fakeElement(), createElement: () => fakeElement(), createTextNode: () => fakeElement() },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, v),
    },
    navigator: {},
    window: {},
    console,
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'), context);
  return (code) => vm.runInContext(code, context);
}

test('cleanPhone strips spaces and punctuation', () => {
  const run = loadApp();
  assert.strictEqual(run('cleanPhone("+49 170 123-4567")'), '+491701234567');
  assert.strictEqual(run('cleanPhone("+1 (555) 123.4567")'), '+15551234567');
});

test('checkContact accepts a valid contact', () => {
  const run = loadApp();
  assert.strictEqual(run('checkContact("Anna", "+49 170 1234567")'), '');
});

test('checkContact rejects bad input', () => {
  const run = loadApp();
  assert.match(run('checkContact("", "+491701234567")'), /enter a name/);
  assert.match(run('checkContact("Anna", "0170 1234567")'), /country code/);
  assert.match(run('checkContact("Anna", "+49 (0)170 1234567")'), /\(0\)/);
  assert.match(run('checkContact("Anna", "+12345")'), /country code/);
});

test('checkContact rejects duplicates but allows editing the same contact', () => {
  const run = loadApp(JSON.stringify([{ id: 'a', name: 'Anna', phone: '+491701234567' }]));
  run('contacts = loadContacts()');
  assert.match(run('checkContact("Bob", "+49 170 1234567")'), /already in your contacts/);
  run('editingId = "a"');
  assert.strictEqual(run('checkContact("Anna", "+49 170 1234567")'), '');
});

test('loadContacts survives corrupt storage and refuses to overwrite it', () => {
  const run = loadApp('{not json');
  assert.strictEqual(run('JSON.stringify(loadContacts())'), '[]');
  assert.strictEqual(run('saveContacts([{id:"x"}])'), false);
});
