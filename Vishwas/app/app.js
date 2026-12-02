'use strict';

// Step 1: emergency contacts, saved in the browser's local storage.
// Step 2 (further down): SOS button, countdown, location, SMS link.
let sosState = 'idle'; // idle | countdown | locating | ready

const STORAGE_KEY = 'sos.contacts';

const form = document.getElementById('contact-form');
const formTitle = document.getElementById('form-title');
const nameInput = document.getElementById('name');
const phoneInput = document.getElementById('phone');
const errorText = document.getElementById('error');
const saveButton = document.getElementById('save');
const cancelButton = document.getElementById('cancel');
const list = document.getElementById('contact-list');
const emptyText = document.getElementById('empty');

let contacts = [];
let editingId = null; // null means we are adding a new contact
let storageReadable = true;

function loadContacts() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(saved)) throw new Error('Not a list');
    return saved;
  } catch {
    // Keep the saved data untouched instead of overwriting it.
    storageReadable = false;
    return [];
  }
}

// Returns true if the new list was saved.
function saveContacts(updated) {
  if (!storageReadable) return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    return false;
  }
  contacts = updated;
  return true;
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
  form.reset();
  errorText.textContent = '';
  formTitle.textContent = 'Add contact';
  saveButton.textContent = 'Add contact';
  cancelButton.hidden = true;
}

function startEdit(contact) {
  editingId = contact.id;
  nameInput.value = contact.name;
  phoneInput.value = contact.phone;
  errorText.textContent = '';
  formTitle.textContent = 'Edit contact';
  saveButton.textContent = 'Save changes';
  cancelButton.hidden = false;
  nameInput.focus();
}

function deleteContact(contact) {
  if (!confirm(`Delete ${contact.name}?`)) return;
  if (!saveContacts(contacts.filter((c) => c.id !== contact.id))) {
    alert('Could not delete. This browser is not allowing changes to saved data.');
    return;
  }
  if (editingId === contact.id) resetForm();
  render();
}

function makeButton(text, label, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.setAttribute('aria-label', label);
  button.addEventListener('click', onClick);
  return button;
}

function render() {
  list.replaceChildren();
  emptyText.hidden = contacts.length > 0;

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
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  const phone = phoneInput.value.trim();

  const problem = checkContact(name, phone);
  if (problem) {
    errorText.textContent = problem;
    return;
  }

  const contact = { id: editingId || newId(), name, phone: cleanPhone(phone) };
  const updated = editingId
    ? contacts.map((c) => (c.id === editingId ? contact : c))
    : [...contacts, contact];

  if (!saveContacts(updated)) {
    errorText.textContent = 'Could not save. This browser is not allowing changes to saved data.';
    return;
  }
  resetForm();
  render();
});

cancelButton.addEventListener('click', resetForm);

contacts = loadContacts();
render();
if (!storageReadable) {
  errorText.textContent = 'Saved contacts could not be read. Nothing has been changed.';
}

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
sosDone.addEventListener('click', resetSos);
