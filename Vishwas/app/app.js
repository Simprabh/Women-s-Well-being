'use strict';

// Step 1: emergency contacts. Step 5: they are saved in Firestore for the
// logged-in user (auth.js connects the store, see contacts-store.js).
// Step 2 (further down): SOS button, countdown, location, SMS link.
let sosState = 'idle'; // idle | countdown | locating | ready

const LOCAL_KEY = 'sos.contacts'; // where contacts were saved before step 5

const form = document.getElementById('contact-form');
const formTitle = document.getElementById('form-title');
const nameInput = document.getElementById('name');
const phoneInput = document.getElementById('phone');
const errorText = document.getElementById('error');
const saveButton = document.getElementById('save');
const cancelButton = document.getElementById('cancel');
const list = document.getElementById('contact-list');
const emptyText = document.getElementById('empty');
const contactsStatus = document.getElementById('contacts-status');
const listError = document.getElementById('list-error');
const retryButton = document.getElementById('contacts-retry');
const importBox = document.getElementById('import-box');
const importButton = document.getElementById('import-contacts');
const importNote = document.getElementById('import-note');

let contacts = [];
let editingId = null; // null means we are adding a new contact
let pendingId = null; // id of a new contact whose save has not been confirmed
let store = null; // set while a user is logged in
let session = 0; // changes on login and logout, so late answers are ignored
let contactsState = 'signedout'; // signedout | loading | ready | failed
let busy = false; // true while a change is being saved

// Says why talking to the database failed.
function failureMessage(error, action) {
  if (navigator.onLine === false) return `Could not ${action}. There is no internet connection.`;
  if (error && error.code === 'timeout') {
    return `Could not confirm that the server could ${action}. Check your internet connection and try again.`;
  }
  if (error && error.code === 'unavailable') {
    return `Could not ${action}. The server cannot be reached. Check your internet connection and try again.`;
  }
  if (error && error.code === 'permission-denied') {
    return `Could not ${action}. The database refused access.`;
  }
  return `Could not ${action}. Please try again.`;
}

// Removes spaces and punctuation, so "+49 170 123-4567" becomes "+491701234567".
function cleanPhone(phone) {
  return phone.replace(/[\s\-./()]/g, '');
}

// Returns an error message, or an empty string if the contact is valid.
function checkContact(name, phone) {
  if (!name) return 'Please enter a name.';
  // "+49 (0)170" is a common way of writing numbers, but the 0 must not be dialled.
  if (phone.includes('(0)')) return 'Please remove "(0)" from the number.';
  const number = cleanPhone(phone);
  if (!/^\+[1-9]\d{6,14}$/.test(number)) {
    return 'Please enter a number starting with + and the country code, for example +49 170 1234567.';
  }
  if (contacts.some((c) => c.id !== editingId && c.phone === number)) {
    return 'This number is already in your contacts.';
  }
  return '';
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function resetForm() {
  editingId = null;
  pendingId = null;
  form.reset();
  errorText.textContent = '';
  formTitle.textContent = 'Add contact';
  saveButton.textContent = 'Add contact';
  cancelButton.hidden = true;
}

function startEdit(contact) {
  if (busy) return;
  editingId = contact.id;
  nameInput.value = contact.name;
  phoneInput.value = contact.phone;
  errorText.textContent = '';
  formTitle.textContent = 'Edit contact';
  saveButton.textContent = 'Save changes';
  cancelButton.hidden = false;
  nameInput.focus();
}

// The form is usable only when the contacts are loaded and nothing is saving.
function updateControls() {
  const locked = busy || contactsState !== 'ready';
  nameInput.disabled = locked;
  phoneInput.disabled = locked;
  saveButton.disabled = locked;
  cancelButton.disabled = busy;
  importButton.disabled = locked;
}

// Runs one change on the server. The screen changes only after it succeeded.
async function change(action, request, apply, messageBox) {
  if (busy || contactsState !== 'ready') return false;
  // Do not even try without internet, so nothing is sent later by surprise.
  if (navigator.onLine === false) {
    messageBox.textContent = failureMessage(null, action);
    return false;
  }
  const mySession = session;
  busy = true;
  messageBox.textContent = '';
  contactsStatus.textContent = 'Saving…';
  updateControls();
  render();
  let failure = null;
  try {
    await request(store);
  } catch (error) {
    failure = error;
  }
  if (mySession !== session) return false; // logged out in the meantime
  busy = false;
  contactsStatus.textContent = '';
  if (failure) {
    messageBox.textContent = failureMessage(failure, action);
  } else {
    apply();
  }
  updateControls();
  render();
  return !failure;
}

async function deleteContact(contact) {
  if (busy) return;
  if (!confirm(`Delete ${contact.name}?`)) return;
  listError.textContent = '';
  await change(
    `delete ${contact.name}`,
    (s) => s.remove(contact.id),
    () => {
      contacts = contacts.filter((c) => c.id !== contact.id);
      if (editingId === contact.id) resetForm();
    },
    listError,
  );
}

function makeButton(text, label, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.disabled = busy;
  button.textContent = text;
  button.setAttribute('aria-label', label);
  button.addEventListener('click', onClick);
  return button;
}

function render() {
  list.replaceChildren();
  emptyText.hidden = contactsState !== 'ready' || contacts.length > 0;

  for (const contact of contacts) {
    // textContent (not innerHTML) so typed text is never run as code.
    const name = document.createElement('strong');
    name.textContent = contact.name;
    const phone = document.createElement('span');
    phone.textContent = contact.phone;

    const actions = document.createElement('div');
    actions.className = 'actions';
    actions.append(
      makeButton('Edit', `Edit ${contact.name}`, () => startEdit(contact)),
      makeButton('Delete', `Delete ${contact.name}`, () => deleteContact(contact)),
    );

    const item = document.createElement('li');
    item.append(name, phone, actions);
    list.append(item);
  }
  // Keep a message that is ready to send in step with the contact list.
  if (typeof sosState !== 'undefined' && sosState === 'ready') showReady();
  // Let the dashboard (modules.js) show the new number of contacts.
  if (typeof window.onContactsChanged === 'function') window.onContactsChanged();
}

async function submitContact() {
  if (busy || contactsState !== 'ready') return;
  const name = nameInput.value.trim();
  const phone = phoneInput.value.trim();

  const problem = checkContact(name, phone);
  if (problem) {
    errorText.textContent = problem;
    return;
  }

  // Keeping the same id on a retry means a slow first save cannot make a duplicate.
  if (!editingId && !pendingId) pendingId = newId();
  const existing = contacts.find((c) => c.id === editingId);
  const contact = {
    id: editingId || pendingId,
    name,
    phone: cleanPhone(phone),
    createdAt: existing ? existing.createdAt : Date.now(),
  };

  await change(
    'save the contact',
    (s) => s.save(contact),
    () => {
      contacts = existing
        ? contacts.map((c) => (c.id === contact.id ? contact : c))
        : [...contacts, contact];
      resetForm();
    },
    errorText,
  );
}

async function loadContacts() {
  const mySession = session;
  contactsState = 'loading';
  contactsStatus.textContent = 'Loading contacts…';
  listError.textContent = '';
  retryButton.hidden = true;
  updateControls();
  render();
  try {
    const loaded = await store.load();
    if (mySession !== session) return;
    contacts = loaded;
    contactsState = 'ready';
    sosNote.textContent = '';
  } catch (error) {
    if (mySession !== session) return;
    contactsState = 'failed';
    listError.textContent = failureMessage(error, 'load your contacts');
    retryButton.hidden = false;
  }
  contactsStatus.textContent = '';
  updateControls();
  render();
  showImport();
}

// Called by auth.js: with a store after login, with null after logout.
function setContactStore(newStore) {
  session++;
  store = newStore;
  contacts = [];
  busy = false;
  contactsState = 'signedout';
  resetForm();
  contactsStatus.textContent = '';
  listError.textContent = '';
  importNote.textContent = '';
  importBox.hidden = true;
  retryButton.hidden = true;
  sosNote.textContent = '';
  sosTo.textContent = '';
  sosPreview.textContent = '';
  sosOpen.href = '#';
  updateControls();
  render();
  if (store) return loadContacts();
}

// --- Contacts saved in this browser before step 5 ---------------------------

// Returns the old list, or null if it is there but cannot be read.
function readLocalContacts() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
    const valid = Array.isArray(saved)
      && saved.every((c) => c && typeof c.name === 'string' && typeof c.phone === 'string');
    return valid ? saved : null;
  } catch {
    return null;
  }
}

function showImport() {
  if (contactsState !== 'ready') return;
  const local = readLocalContacts();
  if (local === null) {
    importNote.textContent = 'Contacts saved in this browser could not be read. Nothing has been changed.';
    return;
  }
  importBox.hidden = local.length === 0;
  importButton.textContent = local.length === 1
    ? 'Copy 1 contact from this browser to my account'
    : `Copy ${local.length} contacts from this browser to my account`;
}

async function importContacts() {
  const local = readLocalContacts();
  if (!local || local.length === 0) return;

  const phones = new Set(contacts.map((c) => c.phone));
  const ids = new Set(contacts.map((c) => c.id));
  const start = Date.now();
  const added = local
    .filter((c) => !phones.has(c.phone))
    .map((c, i) => ({
      id: typeof c.id === 'string' && c.id && !ids.has(c.id) ? c.id : newId(),
      name: c.name,
      phone: c.phone,
      createdAt: start + i,
    }));

  const finish = () => {
    contacts = [...contacts, ...added];
    try {
      localStorage.removeItem(LOCAL_KEY);
    } catch {
      // The button stays, and pressing it again adds nothing twice.
    }
  };

  importNote.textContent = '';
  if (added.length === 0) {
    finish(); // they are all in the account already
  } else if (!(await change('copy the contacts', (s) => s.saveMany(added), finish, importNote))) {
    return;
  }
  importNote.textContent = 'The contacts from this browser are now in your account.';
  render();
  showImport();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  submitContact();
});

cancelButton.addEventListener('click', resetForm);
retryButton.addEventListener('click', loadContacts);
importButton.addEventListener('click', importContacts);

// ---------------------------------------------------------------------------
// Step 2: SOS
// A web page cannot send a text message by itself. It prepares the message and
// the user taps "Open message", then presses Send in the Messages app.
// ---------------------------------------------------------------------------

const MESSAGE_KEY = 'sos.message';
const DEFAULT_MESSAGE = 'I need help. Please call me or come to me now.';
const COUNTDOWN_SECONDS = 3;
const LOCATION_WAIT_MS = 5000;

const sosButton = document.getElementById('sos-button');
const sosProgress = document.getElementById('sos-progress');
const sosStatus = document.getElementById('sos-status');
const sosCancel = document.getElementById('sos-cancel');
const sosReady = document.getElementById('sos-ready');
const sosResult = document.getElementById('sos-result');
const sosTo = document.getElementById('sos-to');
const sosPreview = document.getElementById('sos-preview');
const sosOpen = document.getElementById('sos-open');
const sosCopy = document.getElementById('sos-copy');
const sosCopyNote = document.getElementById('sos-copy-note');
const sosDone = document.getElementById('sos-done');
const sosNote = document.getElementById('sos-note');
const messageInput = document.getElementById('message');

let sosRun = 0; // changes on every start and cancel, so old timers are ignored
let countdownTimer = null;
let locationTimer = null;
let foundCoords = null; // { latitude, longitude, accuracy } or null
let locationProblem = ''; // why there is no location, if so
let finalMessage = '';

// --- Editable message -------------------------------------------------------

function loadMessage() {
  try {
    return localStorage.getItem(MESSAGE_KEY) || DEFAULT_MESSAGE;
  } catch {
    return DEFAULT_MESSAGE;
  }
}

messageInput.value = loadMessage();

messageInput.addEventListener('input', () => {
  try {
    localStorage.setItem(MESSAGE_KEY, messageInput.value);
  } catch {
    // Not saved, but the text still works for this visit.
  }
  if (sosState === 'ready') showReady(); // keep the preview current
});

// --- Flow -------------------------------------------------------------------

function showPanel(which) {
  sosButton.hidden = which !== 'idle';
  sosProgress.hidden = which !== 'progress';
  sosReady.hidden = which !== 'ready';
}

function stopTimers() {
  clearInterval(countdownTimer);
  clearTimeout(locationTimer);
  countdownTimer = null;
  locationTimer = null;
}

function resetSos() {
  sosRun++;
  stopTimers();
  sosState = 'idle';
  sosCopyNote.textContent = '';
  showPanel('idle');
}

function startSos() {
  if (sosState !== 'idle') return;
  sosNote.textContent = '';
  if (contactsState === 'loading') {
    sosNote.textContent = 'Your contacts are still loading. Try again in a moment, or call 112 now.';
    return;
  }
  if (contactsState === 'failed') {
    sosNote.textContent = 'Your contacts could not be loaded. Call 112 now, or press Try again below.';
    return;
  }
  if (contacts.length === 0) {
    sosNote.textContent = 'Add at least one emergency contact below first. In an emergency, call 112 now.';
    return;
  }

  const run = ++sosRun;
  sosState = 'countdown';
  showPanel('progress');
  sosCancel.focus();

  let remaining = COUNTDOWN_SECONDS;
  sosStatus.textContent = `Sending SOS in ${remaining}…`;
  countdownTimer = setInterval(() => {
    if (run !== sosRun) return;
    remaining--;
    if (remaining > 0) {
      sosStatus.textContent = `Sending SOS in ${remaining}…`;
    } else {
      clearInterval(countdownTimer);
      countdownTimer = null;
      findLocation(run);
    }
  }, 1000);
}

function findLocation(run) {
  sosState = 'locating';
  sosStatus.textContent = 'Finding your location… (up to 5 seconds)';

  let finished = false;
  const finish = (coords, problem) => {
    if (finished || run !== sosRun) return;
    finished = true;
    clearTimeout(locationTimer);
    locationTimer = null;
    foundCoords = coords;
    locationProblem = problem;
    sosState = 'ready';
    showReady();
    sosOpen.focus();
  };

  // Our own timer, so we never wait longer than 5 seconds, whatever the phone does.
  locationTimer = setTimeout(() => finish(null, 'Finding your location took too long.'), LOCATION_WAIT_MS);

  if (!('geolocation' in navigator)) {
    finish(null, 'This browser cannot find your location.');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (position) => finish(position.coords, ''),
    (error) => finish(null, error.code === 1
      ? 'Location is not allowed for this page.'
      : 'Your location could not be found.'),
    { enableHighAccuracy: true, timeout: LOCATION_WAIT_MS, maximumAge: 10000 },
  );
}

// --- Message and SMS link ---------------------------------------------------

function buildMessage() {
  const text = messageInput.value.trim() || DEFAULT_MESSAGE;
  if (!foundCoords) return `${text}\nMy location is not available.`;
  const { latitude, longitude } = foundCoords;
  return `${text}\nMy location: https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
}

function showReady() {
  if (contacts.length === 0) {
    resetSos();
    sosNote.textContent = 'All contacts were deleted, so the SOS was stopped.';
    return;
  }
  finalMessage = buildMessage();

  if (foundCoords) {
    const metres = Math.round(foundCoords.accuracy || 0);
    sosResult.textContent = metres
      ? `Location found (accurate to about ${metres} m). It is included below.`
      : 'Location found. It is included below.';
  } else {
    sosResult.textContent = `${locationProblem} The message is ready without your location.`;
  }

  sosTo.textContent = contacts.map((c) => c.name).join(', ');
  sosPreview.textContent = finalMessage;

  // iPhone format: sms:number1,number2&body=text
  const numbers = contacts.map((c) => c.phone).join(',');
  sosOpen.href = `sms:${numbers}&body=${encodeURIComponent(finalMessage)}`;
  showPanel('ready');
}

async function copyMessage() {
  let copied = false;
  try {
    await navigator.clipboard.writeText(finalMessage);
    copied = true;
  } catch {
    // Older settings: select a temporary text box and use the old copy command.
    const box = document.createElement('textarea');
    box.value = finalMessage;
    box.style.position = 'fixed';
    box.style.opacity = '0';
    document.body.append(box);
    box.focus();
    box.select();
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    box.remove();
  }
  sosCopyNote.textContent = copied
    ? 'Message copied. Paste it into any chat app.'
    : 'Could not copy. Press and hold the message above to copy it.';
}

sosButton.addEventListener('click', startSos);
sosCancel.addEventListener('click', () => {
  resetSos();
  sosNote.textContent = 'SOS cancelled. Nothing was sent.';
});
sosCopy.addEventListener('click', copyMessage);
// Records that an SOS message was opened (no location is stored). This must
// never delay or block the message, so errors are ignored.
sosOpen.addEventListener('click', () => {
  if (typeof window.logSosAlert !== 'function') return;
  Promise.resolve()
    .then(() => window.logSosAlert({ contactCount: contacts.length, hasLocation: Boolean(foundCoords) }))
    .catch(() => {});
});
sosDone.addEventListener('click', resetSos);

updateControls();
render();
