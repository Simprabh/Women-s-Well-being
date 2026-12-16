'use strict';

// Modules 2 to 6: Safety tips, Learn, Health, Help lines, Ask (simple helper),
// plus the tabs that switch between all six modules. Content is in content.js.

const PAGES = ['sos', 'safety', 'learn', 'health', 'support', 'ask'];

// ---------------------------------------------------------------------------
// Module 6: Ask. A simple rule-based helper that answers from this app's own
// content. It is not a real AI: nothing is sent anywhere and nothing is saved.
// ---------------------------------------------------------------------------

// Checked first, so a person at risk always gets crisis numbers.
const SELF_HARM_WORDS = ['suicide', 'kill myself', 'end my life', 'hurt myself', 'harm myself', 'self-harm', 'self harm', 'want to die'];
const DANGER_WORDS = ['danger', 'attack', 'hit me', 'hits me', 'hurting me', 'hurts me', 'beat me', 'beats me', 'followed', 'following me',
  'rape', 'raped', 'assault', 'threat', 'unsafe', 'scared', 'afraid', 'abuse', 'abused', 'violence', 'violent', 'stalk', 'kill me'];

const TOPICS = [
  {
    words: ['helpline', 'hotline', 'number', 'phone', 'call', 'shelter', 'support', 'police station', 'hospital', 'pharmacy', 'nearby', 'near me'],
    answer: 'The Help lines tab has free help lines by country and topic, and buttons to find the nearest police station, hospital or pharmacy.',
    page: 'support',
  },
  {
    words: ['walk', 'night', 'taxi', 'uber', 'train', 'bus', 'transport', 'date', 'dating', 'drink', 'party', 'online', 'password',
      'location', 'self-defence', 'self defence', 'self-defense', 'self defense', 'defend', 'grab'],
    answer: 'The Safety tips tab has short tips for walking alone, transport, dates, online safety and what to do if someone attacks you.',
    page: 'safety',
  },
  {
    words: ['period', 'menstru', 'pregnan', 'contracept', 'sleep', 'stress', 'anxi', 'depress', 'mood', 'check-up', 'checkup',
      'screening', 'health', 'doctor', 'pain'],
    answer: 'The Health tab has general information. I cannot give a diagnosis; for symptoms or worries, please see a doctor.',
    page: 'health',
  },
  {
    words: ['course', 'learn', 'safety plan', 'plan to leave', 'friend', 'warning sign', 'controlling', 'relationship', 'partner'],
    answer: 'The Learn tab has short courses, for example on recognising abuse, making a safety plan and helping a friend.',
    page: 'learn',
  },
  {
    words: ['sos', 'contact', 'alert', 'message', 'emergency button'],
    answer: 'On the SOS tab you save trusted contacts. When you press SOS, the app prepares a message with your location for them, and you press Send.',
    page: 'sos',
  },
];

// True if a word or phrase starts at a word boundary, so "plan" does not match "explain".
function includesAny(text, words) {
  return words.some((word) => new RegExp(`\\b${word}`).test(text));
}

// Help line rows for one country and some categories.
function linesFor(country, categories) {
  return HELPLINES.filter((h) => h.country === country && categories.includes(h.category));
}

// Returns { urgent, text, page, numbers }. "page" is a tab to suggest, or null.
function assistantReply(question, country = 'DE') {
  const text = String(question || '').toLowerCase().trim();
  if (!text) return { urgent: false, text: 'Please type a question.', page: null, numbers: [] };

  if (includesAny(text, SELF_HARM_WORDS)) {
    return {
      urgent: true,
      text: 'I am sorry you are feeling this way. You do not have to go through it alone. Please talk to someone now: call a crisis line below, or 112 if you are in danger.',
      page: 'support',
      numbers: linesFor(country, ['emergency', 'crisis']),
    };
  }
  if (includesAny(text, DANGER_WORDS)) {
    return {
      urgent: true,
      text: 'If you are in danger right now, call 112 or use the SOS tab. These lines can also help, free and confidential:',
      page: 'sos',
      numbers: linesFor(country, ['emergency', 'violence']),
    };
  }
  const topic = TOPICS.find((t) => includesAny(text, t.words));
  if (topic) return { urgent: false, text: topic.answer, page: topic.page, numbers: [] };
  return {
    urgent: false,
    text: 'I am a simple helper and can only answer about this app\'s topics: safety tips, courses, health information, help lines and the SOS button. Try asking, for example, "How do I stay safe on a night bus?"',
    page: null,
    numbers: [],
  };
}

// ---------------------------------------------------------------------------
// Everything below needs the page. Tests load only the part above.
// ---------------------------------------------------------------------------

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text; // textContent: never run as code
  if (className) node.className = className;
  return node;
}

function helplineItem(line) {
  const item = el('li');
  item.className = `line cat-${line.category}`;
  item.append(el('span', SUPPORT_CATEGORIES[line.category], 'chip'), el('strong', line.name));
  const call = el('a', `Call ${line.number}`, 'button call');
  call.href = telLink(line.number);
  item.append(el('span', line.hours, 'note'), call);
  if (line.web) {
    const link = el('a', line.web.replace('https://', ''));
    link.href = line.web;
    link.target = '_blank';
    link.rel = 'noopener';
    item.append(link);
  }
  return item;
}

// --- Tabs -------------------------------------------------------------------

function showPage(name) {
  const page = PAGES.includes(name) ? name : 'sos';
  for (const p of PAGES) document.getElementById(`page-${p}`).hidden = p !== page;
  for (const button of document.querySelectorAll('#nav button')) {
    if (button.dataset.page === page) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
}

function setUpTabs() {
  for (const button of document.querySelectorAll('#nav button')) {
    button.addEventListener('click', () => {
      if (location.hash === `#${button.dataset.page}`) showPage(button.dataset.page);
      else location.hash = button.dataset.page;
      window.scrollTo(0, 0);
    });
  }
  for (const link of document.querySelectorAll('[data-go]')) {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      location.hash = link.dataset.go;
    });
  }
  window.addEventListener('hashchange', () => showPage(location.hash.slice(1)));
  showPage(location.hash.slice(1));
}

// --- Module 2: Safety tips ---------------------------------------------------

function renderSafety() {
  const box = document.getElementById('safety-list');
  for (const group of SAFETY_TIPS) {
    const details = el('details');
    details.append(el('summary', group.situation));
    const list = el('ul', undefined, 'tips');
    for (const tip of group.tips) list.append(el('li', tip));
    details.append(list);
    box.append(details);
  }
}

// --- Module 4: Health --------------------------------------------------------

function renderHealth() {
  const box = document.getElementById('health-list');
  for (const topic of HEALTH_TOPICS) {
    const details = el('details');
    details.append(el('summary', topic.title), el('p', topic.text));
    box.append(details);
  }
}

// --- Sources (shown under Health and Help lines) -----------------------------

function renderSources(boxId) {
  const box = document.getElementById(boxId);
  const list = el('ul', undefined, 'sources');
  for (const source of SOURCES) {
    const item = el('li');
    const link = el('a', source.org);
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener';
    item.append(link, el('span', source.topic, 'note'));
    list.append(item);
  }
  box.append(el('h3', 'Sources'), list);
}

// --- Quick exit ----------------------------------------------------------------
// Replaces this page with a neutral one, so the Back button does not return
// here. Older pages in the browser history stay; the Safety tips say so.

const QUICK_EXIT_URL = 'https://www.google.com/search?q=weather';

function quickExit() {
  document.body.hidden = true;
  location.replace(QUICK_EXIT_URL);
}

function setUpQuickExit() {
  document.getElementById('quick-exit').addEventListener('click', quickExit);
  let lastEscape = 0;
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const now = Date.now();
    if (now - lastEscape < 1000) quickExit();
    lastEscape = now;
  });
}

// Link to a map search that the map app answers with the phone's own location.
function nearbyLink(query) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${query} near me`)}`;
}

function renderNearby() {
  const box = document.getElementById('nearby-list');
  for (const place of NEARBY) {
    const link = el('a', place.label, 'button');
    link.href = nearbyLink(place.query);
    link.target = '_blank';
    link.rel = 'noopener';
    box.append(link);
  }
}

// --- Module 5: Help lines ----------------------------------------------------

const countrySelect = () => document.getElementById('support-country');

function renderSupport() {
  const country = countrySelect().value;
  const category = document.getElementById('support-category').value;
  const list = document.getElementById('helpline-list');
  const lines = HELPLINES.filter((h) => h.country === country && (category === 'all' || h.category === category));
  list.replaceChildren(...lines.map(helplineItem));
  document.getElementById('helpline-empty').hidden = lines.length > 0;
}

function setUpSupport() {
  const countries = countrySelect();
  for (const [code, name] of Object.entries(COUNTRIES)) countries.append(new Option(name, code));
  const categories = document.getElementById('support-category');
  categories.append(new Option('All topics', 'all'));
  for (const [code, name] of Object.entries(SUPPORT_CATEGORIES)) categories.append(new Option(name, code));
  countries.addEventListener('change', renderSupport);
  categories.addEventListener('change', renderSupport);
  renderSupport();
}

// --- Module 3: Learn (progress saved per user) -------------------------------

let learnStore = null; // set while a user is logged in
let learnSession = 0;
let doneCourses = new Set();
let learnState = 'signedout'; // signedout | loading | ready | failed
let learnBusy = false;

function learnMessage(error, action) {
  if (navigator.onLine === false) return `Could not ${action}. There is no internet connection.`;
  if (error && error.code === 'permission-denied') return `Could not ${action}. The database refused access.`;
  return `Could not ${action}. Check your internet connection and try again.`;
}

function renderLearn() {
  const box = document.getElementById('course-list');
  const note = document.getElementById('learn-note');
  if (learnState === 'signedout') note.textContent = 'Log in on the SOS tab to save which courses you have finished.';
  else if (learnState === 'loading') note.textContent = 'Loading your progress…';
  else if (learnState === 'ready') note.textContent = `You have finished ${doneCourses.size} of ${COURSES.length} courses.`;
  else note.textContent = '';
  const bar = document.getElementById('learn-bar');
  bar.style.width = learnState === 'ready' ? `${Math.round((doneCourses.size / COURSES.length) * 100)}%` : '0%';

  box.replaceChildren();
  for (const course of COURSES) {
    const done = doneCourses.has(course.id);
    const card = el('article', undefined, done ? 'course done' : 'course');
    card.append(el('h3', done ? `${course.title} ✓` : course.title), el('p', `About ${course.minutes} minutes`, 'note'));
    for (const lesson of course.lessons) {
      const details = el('details');
      details.append(el('summary', lesson.title), el('p', lesson.text));
      card.append(details);
    }
    const button = el('button', done ? 'Mark as not done' : 'Mark as done', done ? '' : 'primary');
    button.type = 'button';
    button.disabled = learnState !== 'ready' || learnBusy;
    button.addEventListener('click', () => toggleCourse(course, !done));
    card.append(button);
    box.append(card);
  }
}

async function toggleCourse(course, done) {
  if (learnBusy || learnState !== 'ready') return;
  const error = document.getElementById('learn-error');
  if (navigator.onLine === false) {
    error.textContent = learnMessage(null, 'save your progress');
    return;
  }
  const mySession = learnSession;
  learnBusy = true;
  error.textContent = '';
  renderLearn();
  try {
    await learnStore.setDone(course.id, done);
    if (mySession !== learnSession) return;
    if (done) doneCourses.add(course.id);
    else doneCourses.delete(course.id);
  } catch (failure) {
    if (mySession !== learnSession) return;
    error.textContent = learnMessage(failure, 'save your progress');
  }
  learnBusy = false;
  renderLearn();
}

async function loadProgress() {
  const mySession = learnSession;
  const error = document.getElementById('learn-error');
  const retry = document.getElementById('learn-retry');
  learnState = 'loading';
  error.textContent = '';
  retry.hidden = true;
  renderLearn();
  try {
    const done = await learnStore.load();
    if (mySession !== learnSession) return;
    doneCourses = done;
    learnState = 'ready';
  } catch (failure) {
    if (mySession !== learnSession) return;
    learnState = 'failed';
    error.textContent = learnMessage(failure, 'load your progress');
    retry.hidden = false;
  }
  renderLearn();
}

// Called by auth.js: with a store after login, with null after logout.
function setLearnStore(store) {
  learnSession++;
  learnStore = store;
  doneCourses = new Set();
  learnBusy = false;
  learnState = store ? 'loading' : 'signedout';
  document.getElementById('learn-error').textContent = '';
  document.getElementById('learn-retry').hidden = true;
  renderLearn();
  if (store) loadProgress();
}

// --- Module 6: Ask -----------------------------------------------------------

const PAGE_NAMES = { sos: 'SOS', safety: 'Safety tips', learn: 'Learn', health: 'Health', support: 'Help lines' };

function addChat(who, reply) {
  const log = document.getElementById('chat-log');
  const bubble = el('div', undefined, `bubble ${who}${reply.urgent ? ' urgent' : ''}`);
  bubble.append(el('p', reply.text));
  if (reply.numbers && reply.numbers.length) {
    const list = el('ul', undefined, 'lines');
    list.append(...reply.numbers.map(helplineItem));
    bubble.append(list);
  }
  if (reply.page) {
    const link = el('a', `Open ${PAGE_NAMES[reply.page]}`, 'button');
    link.href = `#${reply.page}`;
    bubble.append(link);
  }
  log.append(bubble);
  bubble.scrollIntoView({ block: 'nearest' });
}

function setUpAsk() {
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  for (const chip of document.querySelectorAll('#chat-suggest button')) {
    chip.addEventListener('click', () => {
      input.value = chip.textContent;
      form.requestSubmit();
    });
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question) return;
    addChat('me', { text: question });
    addChat('bot', assistantReply(question, countrySelect().value === 'IN' ? 'IN' : 'DE'));
    input.value = '';
  });
}

if (typeof document !== 'undefined' && document.getElementById('nav')) {
  renderSafety();
  renderHealth();
  setUpSupport();
  renderNearby();
  renderSources('health-sources');
  renderSources('support-sources');
  setUpQuickExit();
  setUpAsk();
  setLearnStore(null);
  document.getElementById('learn-retry').addEventListener('click', loadProgress);
  setUpTabs();
  window.setLearnStore = setLearnStore;
}

if (typeof module !== 'undefined') module.exports = { assistantReply, linesFor, nearbyLink, PAGES };
