'use strict';

// Step 1: emergency contacts, saved in the browser's local storage.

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
