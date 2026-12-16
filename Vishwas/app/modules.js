'use strict';

// Modules 2 to 6: Safety tips, Learn, Health, Help lines, Ask (simple helper),
// plus the tabs that switch between all six modules. Content is in content.js.

const PAGES = ['sos', 'safety', 'learn', 'health', 'support', 'tools', 'ask'];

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
    words: ['fake call', 'timer', 'safe walk', 'walk home', 'walking home', 'uncomfortable', 'get away'],
    answer: 'The Tools tab has a Safe walk timer, which checks on you when you walk home, and a Fake call to help you leave an uncomfortable situation.',
    page: 'tools',
  },
  {
    words: ['helpline', 'hotline', 'number', 'phone', 'call', 'shelter', 'support', 'police station', 'hospital', 'pharmacy', 'nearby', 'near me', 'map'],
    answer: 'The Help lines tab has free help lines by country and topic, and a map of the nearest police stations, hospitals and pharmacies.',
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
// Pure helpers for the map and the timers (tested without a page).
// ---------------------------------------------------------------------------

const PLACE_TYPES = {
  police: { label: 'Police', color: '#2b5fd9' },
  hospital: { label: 'Hospital', color: '#e8336d' },
  pharmacy: { label: 'Pharmacy', color: '#12805c' },
};

// Straight-line distance in kilometres between two points (haversine formula).
function distanceKm(lat1, lon1, lat2, lon2) {
  const rad = (d) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2
    + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// The OpenStreetMap (Overpass) question: police, hospitals and pharmacies near a point.
function overpassQuery(lat, lon, radiusM = 3000) {
  const around = `(around:${radiusM},${lat.toFixed(5)},${lon.toFixed(5)})`;
  return `[out:json][timeout:20];(nwr["amenity"~"^(police|hospital|pharmacy)$"]${around};);out center 60;`;
}

// Turns the Overpass answer into a short list, nearest first.
function parsePlaces(data, lat, lon, max = 12) {
  const elements = data && Array.isArray(data.elements) ? data.elements : [];
  return elements
    .map((e) => {
      const tags = e.tags || {};
      const type = tags.amenity;
      const pLat = e.lat ?? (e.center && e.center.lat);
      const pLon = e.lon ?? (e.center && e.center.lon);
      if (!PLACE_TYPES[type] || typeof pLat !== 'number' || typeof pLon !== 'number') return null;
      return {
        type,
        name: String(tags.name || PLACE_TYPES[type].label),
        lat: pLat,
        lon: pLon,
        km: distanceKm(lat, lon, pLat, pLon),
        phone: typeof tags.phone === 'string' ? tags.phone : '',
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.km - b.km)
    .slice(0, max);
}

function formatDistance(km) {
  return km < 1 ? `${Math.round(km * 100) * 10} m` : `${km.toFixed(1)} km`;
}

// 75 seconds -> "1:15"; 3725 seconds -> "62:05".
function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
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
  if (page === 'support') ensureMap();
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
  countries.addEventListener('change', () => {
    renderSupport();
    const start = MAP_START[countries.value];
    if (map && start && !located) map.setView(start.center, start.zoom);
  });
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
  if (document.getElementById('dash')) updateDash();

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

// --- Dashboard and "I'm safe" check-in (SOS tab, after login) ---------------
// Uses "contacts" and "contactsState" from app.js (shared page scripts).

const CHECKIN_MESSAGE = "I'm safe. Just letting you know I'm OK.";

// Same link format as the SOS message: sms:number1,number2&body=text
function checkinLink(list) {
  return `sms:${list.map((c) => c.phone).join(',')}&body=${encodeURIComponent(CHECKIN_MESSAGE)}`;
}

function updateDash() {
  const ready = contactsState === 'ready';
  const count = ready ? contacts.length : 0;
  document.getElementById('stat-contacts').textContent = ready ? String(count) : '–';
  document.getElementById('stat-courses').textContent = learnState === 'ready'
    ? `${doneCourses.size}/${COURSES.length}`
    : `–/${COURSES.length}`;
  const status = document.getElementById('dash-status');
  if (!ready) status.textContent = 'Loading your contacts…';
  else if (count === 0) status.textContent = 'Add a trusted contact below to use SOS';
  else status.textContent = `Ready: SOS goes to ${count} ${count === 1 ? 'contact' : 'contacts'}`;
  status.classList.toggle('warn', ready && count === 0);
  document.getElementById('checkin').href = ready && count > 0 ? checkinLink(contacts) : '#';
}

function setUpCheckin() {
  const note = document.getElementById('checkin-note');
  document.getElementById('checkin').addEventListener('click', (event) => {
    note.textContent = '';
    if (contactsState !== 'ready' || contacts.length === 0) {
      event.preventDefault();
      note.textContent = 'Add a trusted contact first.';
      return;
    }
    note.textContent = 'Your messages app opens with the text ready. Press Send.';
  });
  window.onContactsChanged = updateDash;
  updateDash();
}

// --- Module 6: Ask -----------------------------------------------------------

const PAGE_NAMES = { sos: 'SOS', safety: 'Safety tips', learn: 'Learn', health: 'Health', support: 'Help lines', tools: 'Tools' };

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


// --- Light and dark mode -------------------------------------------------------

function currentTheme() {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === 'light' || chosen === 'dark') return chosen;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function setUpTheme() {
  const button = document.getElementById('theme-toggle');
  const label = () => {
    button.setAttribute('aria-label', currentTheme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  };
  button.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Works for this visit even if it cannot be remembered.
    }
    label();
  });
  label();
}

// --- Map of nearby help (Leaflet + OpenStreetMap, loaded only when asked) -------

const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist';
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
let leafletLoading = null;
let map = null;
let mapLayer = null;
let located = false; // true once the map shows the user's own location

function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (!leafletLoading) {
    leafletLoading = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = `${LEAFLET}/leaflet.css`;
      document.head.append(css);
      const script = document.createElement('script');
      script.src = `${LEAFLET}/leaflet.js`;
      script.onload = resolve;
      script.onerror = () => { leafletLoading = null; reject(new Error('map library')); };
      document.head.append(script);
    });
  }
  return leafletLoading;
}

// Where the map starts before the user shares a location, by the chosen country.
const MAP_START = {
  DE: { center: [51.16, 10.45], zoom: 6 },
  IN: { center: [20.59, 78.96], zoom: 5 },
  EU: { center: [50.1, 9.6], zoom: 4 },
};

// Shows the map as soon as the Help tab opens, so it is always visible.
async function ensureMap() {
  const box = document.getElementById('map');
  const status = document.getElementById('map-status');
  box.hidden = false;
  if (map) {
    map.invalidateSize(); // the tab was hidden, so Leaflet must measure again
    return;
  }
  try {
    await loadLeaflet();
  } catch {
    box.hidden = true;
    status.textContent = 'The map could not be loaded. Check your internet connection, or use the map app buttons below.';
    return;
  }
  if (map) return;
  const start = MAP_START[countrySelect().value] || MAP_START.DE;
  map = L.map(box, { zoomControl: true }).setView(start.center, start.zoom);
  let tileProblem = false;
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  }).on('tileerror', () => {
    if (tileProblem) return;
    tileProblem = true;
    document.getElementById('map-tiles-note').hidden = false;
  }).addTo(map);
  mapLayer = L.layerGroup().addTo(map);
}

function myPosition() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This browser cannot find your location.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve(p.coords),
      (e) => reject(new Error(e.code === 1
        ? 'Location is not allowed. Allow it in your browser settings, or use the map app buttons below.'
        : 'Your location could not be found. Try again outside, or use the map app buttons below.')),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  });
}

async function findPlaces(lat, lon) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(OVERPASS_URL, {
      method: 'POST',
      body: new URLSearchParams({ data: overpassQuery(lat, lon) }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    return parsePlaces(await response.json(), lat, lon);
  } finally {
    clearTimeout(timer);
  }
}

function directionsLink(place) {
  return `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`;
}

function renderPlaces(places) {
  const list = document.getElementById('place-list');
  list.replaceChildren(...places.map((place) => {
    const item = el('li', undefined, `place type-${place.type}`);
    const dot = el('span', undefined, 'dot');
    dot.style.background = PLACE_TYPES[place.type].color;
    const text = el('div');
    text.append(el('strong', place.name), el('span', `${PLACE_TYPES[place.type].label} · ${formatDistance(place.km)}`, 'note'));
    const go = el('a', 'Directions', 'button');
    go.href = directionsLink(place);
    go.target = '_blank';
    go.rel = 'noopener';
    item.append(dot, text, go);
    return item;
  }));
}

async function showMap() {
  const button = document.getElementById('map-button');
  const status = document.getElementById('map-status');
  const box = document.getElementById('map');
  button.disabled = true;
  status.textContent = 'Finding your location…';
  try {
    const coords = await myPosition();
    status.textContent = 'Loading the map…';
    await ensureMap();
    if (!map) throw new Error('map library');
    box.hidden = false;
    const here = [coords.latitude, coords.longitude];
    map.setView(here, 15);
    located = true;
    if (mapLayer) mapLayer.remove();
    mapLayer = L.layerGroup().addTo(map);
    L.circleMarker(here, { radius: 10, color: '#fff', weight: 3, fillColor: '#e8336d', fillOpacity: 1 })
      .addTo(mapLayer).bindPopup('You are here');
    status.textContent = 'Searching for police, hospitals and pharmacies nearby…';
    const places = await findPlaces(coords.latitude, coords.longitude);
    for (const place of places) {
      L.circleMarker([place.lat, place.lon], { radius: 8, color: '#fff', weight: 2, fillColor: PLACE_TYPES[place.type].color, fillOpacity: 1 })
        .addTo(mapLayer)
        .bindPopup(`${PLACE_TYPES[place.type].label}: ${place.name.replace(/[<>&"]/g, '')} (${formatDistance(place.km)})`);
    }
    renderPlaces(places);
    if (places.length) map.fitBounds(L.featureGroup(mapLayer.getLayers()).getBounds(), { padding: [30, 30], maxZoom: 16 });
    status.textContent = places.length
      ? `Found ${places.length} places within 3 km. In an emergency, call 112.`
      : 'No police station, hospital or pharmacy found within 3 km. Use the map app buttons below, or call 112.';
  } catch (error) {
    status.textContent = error.message && !/status|map library|abort|fetch/i.test(error.message)
      ? error.message
      : 'The map could not be loaded. Check your internet connection, or use the map app buttons below.';
  }
  button.disabled = false;
  button.textContent = located ? 'Search again from here' : 'Find help near me';
}

// --- Module 7: Safe walk timer ---------------------------------------------------

const ANSWER_SECONDS = 30;
let walkEnd = 0;
let walkTimer = null;
let answerEnd = 0;

function walkShow(which) {
  document.getElementById('walk-setup').hidden = which !== 'setup';
  document.getElementById('walk-running').hidden = which !== 'running';
  document.getElementById('walk-alert').hidden = which !== 'alert';
}

function walkStop(message) {
  clearInterval(walkTimer);
  walkTimer = null;
  walkShow('setup');
  document.getElementById('walk-note').textContent = message || '';
}

function walkTick() {
  const now = Date.now();
  if (answerEnd) {
    const left = (answerEnd - now) / 1000;
    document.getElementById('walk-countdown').textContent = String(Math.max(0, Math.ceil(left)));
    if (left <= 0) walkSos();
    return;
  }
  const left = (walkEnd - now) / 1000;
  document.getElementById('walk-time').textContent = formatClock(left);
  if (left <= 0) {
    answerEnd = now + ANSWER_SECONDS * 1000;
    walkShow('alert');
    document.getElementById('walk-ok').focus();
    if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]);
    beep();
  }
}

function walkSos() {
  answerEnd = 0;
  walkStop('Safe walk ended without an answer, so SOS was started.');
  location.hash = 'sos';
  startSos();
}

function setUpWalk() {
  document.getElementById('walk-start').addEventListener('click', () => {
    unlockSound();
    const minutes = Number(document.getElementById('walk-minutes').value);
    walkEnd = Date.now() + minutes * 60 * 1000;
    answerEnd = 0;
    document.getElementById('walk-note').textContent = '';
    walkShow('running');
    walkTick();
    walkTimer = setInterval(walkTick, 1000);
  });
  document.getElementById('walk-more').addEventListener('click', () => {
    walkEnd += 5 * 60 * 1000;
    walkTick();
  });
  document.getElementById('walk-done').addEventListener('click', () => walkStop('Great, you arrived safely. Timer stopped.'));
  document.getElementById('walk-ok').addEventListener('click', () => {
    answerEnd = 0;
    walkStop('Glad you are safe. Timer stopped.');
  });
  document.getElementById('walk-sos').addEventListener('click', walkSos);
}

// --- Module 7: Fake call ------------------------------------------------------------
// The sound is made with the Web Audio API, so no audio file is needed.

let audio = null;
let ringTimer = null;
let ringing = null;
let callTimer = null;

// Browsers only allow sound after a tap, so the context is created on a tap.
function unlockSound() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch {
    audio = null;
  }
}

function tone(freq, start, length) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

function beep() {
  if (!audio) return;
  const t = audio.currentTime;
  tone(880, t, 0.25);
  tone(880, t + 0.4, 0.25);
}

function ringOnce() {
  if (navigator.vibrate) navigator.vibrate([800, 400, 800]);
  if (!audio) return;
  const t = audio.currentTime;
  for (let i = 0; i < 2; i++) {
    tone(440, t + i * 0.5, 0.4);
    tone(480, t + i * 0.5, 0.4);
  }
}

function stopRinging() {
  clearInterval(ringing);
  ringing = null;
  if (navigator.vibrate) navigator.vibrate(0);
}

function endFakeCall() {
  stopRinging();
  clearInterval(callTimer);
  callTimer = null;
  document.getElementById('fake-screen').hidden = true;
  document.body.classList.remove('calling');
}

function startFakeCall() {
  const screen = document.getElementById('fake-screen');
  document.getElementById('fake-caller').textContent = document.getElementById('fake-name').value.trim() || 'Mum';
  document.getElementById('fake-state').textContent = 'Incoming call';
  document.getElementById('fake-accept').hidden = false;
  document.getElementById('fake-decline').textContent = 'Decline';
  document.getElementById('fake-note').textContent = '';
  screen.hidden = false;
  document.body.classList.add('calling');
  ringOnce();
  ringing = setInterval(ringOnce, 3000);
}

function setUpFakeCall() {
  document.getElementById('fake-start').addEventListener('click', () => {
    unlockSound();
    clearTimeout(ringTimer);
    const seconds = Number(document.getElementById('fake-delay').value);
    document.getElementById('fake-note').textContent = `Your phone will ring in ${seconds} seconds. Keep this page open.`;
    ringTimer = setTimeout(startFakeCall, seconds * 1000);
  });
  document.getElementById('fake-accept').addEventListener('click', () => {
    stopRinging();
    const started = Date.now();
    document.getElementById('fake-accept').hidden = true;
    document.getElementById('fake-decline').textContent = 'End call';
    const show = () => {
      document.getElementById('fake-state').textContent = formatClock((Date.now() - started) / 1000);
    };
    show();
    callTimer = setInterval(show, 1000);
  });
  document.getElementById('fake-decline').addEventListener('click', endFakeCall);
}

if (typeof document !== 'undefined' && document.getElementById('nav')) {
  renderSafety();
  renderHealth();
  setUpSupport();
  renderNearby();
  renderSources('health-sources');
  renderSources('support-sources');
  setUpQuickExit();
  setUpCheckin();
  setUpTheme();
  setUpWalk();
  setUpFakeCall();
  document.getElementById('map-button').addEventListener('click', showMap);
  setUpAsk();
  setLearnStore(null);
  document.getElementById('learn-retry').addEventListener('click', loadProgress);
  setUpTabs();
  window.setLearnStore = setLearnStore;
}

if (typeof module !== 'undefined') module.exports = { assistantReply, linesFor, nearbyLink, checkinLink, distanceKm, overpassQuery, parsePlaces, formatDistance, formatClock, PAGES };
