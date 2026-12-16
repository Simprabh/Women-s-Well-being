# Specification: Women's Safety and Well-Being App (Vishwas, Claude branch)

Status: v1.0, all six modules built (prototype). Prompts given to Claude are stored in section 9 and evolve into this specification.

## 1. Purpose
A mobile-friendly web app that helps women stay safe and look after their well-being. Societal value: quick access to help in an emergency, plus reliable information on self-defence, education, health and support.

## 2. Users
- Women who want fast emergency help and trustworthy information.
- Their emergency contacts (receive alerts).

## 3. Technology
- Front end: plain HTML, CSS and JavaScript with no build step (mobile first), kept in one folder.
- Storage: emergency contacts are saved in Firestore at users/{uid}/contacts for the logged-in user. The SOS message text stays in the browser's local storage.
- Back end: Firebase Authentication (email and password) and Firestore (EU region) are in use. Firebase Hosting comes later.
- AI Assistant: Cloud Function that calls the Claude API. The API key is never stored in the front end or in this public repository.
- Developer tool: Claude Code, started only in my own working folder.

## 4. Modules (the team's six, plus one extra)
1. **Emergency SOS (tab "SOS"):** one large button; sends a prefilled message with a map link to the saved emergency contacts; user can add, edit and delete contacts. Login required.
2. **Self-defence (tab "Safety tips"):** short tips grouped by six situations (walking alone, being followed, transport, dating, online, attack). No login.
3. **Education (tab "Learn"):** four short courses with lessons; a logged-in user can mark courses as done, saved per user.
4. **Women's Health (tab "Health"):** six general information topics; no diagnosis, with a clear note to see a doctor. No login.
5. **Support (tab "Help"):** help lines for Germany, India and the EU, filtered by country and category, with Call buttons. Numbers checked against official sources (December 2026). A map (Leaflet with OpenStreetMap) shows the user's location and the nearest police stations, hospitals and pharmacies with distance and directions; the location is sent only to the OpenStreetMap search and is not saved. No login.
6. **AI Assistant (tab "Ask"):** for this prototype, a simple rule-based helper that answers from the app's own content and follows section 5 (danger and self-harm words always show emergency and crisis numbers first). Nothing is sent or saved. A real AI (Cloud Function calling the Claude API) is the next step; it needs the paid Firebase Blaze plan and an API key kept on the server.
7. **Safety tools (tab "Tools", extra module):** a Safe walk timer (if the user does not check in when it ends, the app asks "Are you OK?" and starts the SOS after 30 seconds with no answer) and a Fake call (a pretend incoming call screen with ringtone and vibration, to leave an uncomfortable situation). No login; nothing is saved.

## 5. AI Assistant safety rules
- No medical or legal diagnosis; say clearly that it is not a professional.
- Always show emergency and helpline numbers when a user describes danger.
- Keep answers short and in simple language.
- Do not store more personal data than needed.

## 6. Data (Firestore collections)
Built in Firestore, all under the logged-in user:
- users/{uid}/contacts: emergency contacts (dimension).
- users/{uid}/sosAlerts: one row each time an SOS message is opened, with time, status, number of contacts and whether a location was found; the location itself is not stored (fact table).
- users/{uid}/courseProgress/{courseId}: which courses the user finished (junction between users and courses).
Kept in the app's code for now (content.js), because they are the same for every user: courses, support resources, safety tips, health topics.
Not built: ai_chats (the helper saves nothing).
Security rules (firestore.rules): a signed-in user can read and write only their own users/{uid} data; everything else is denied.
Reference values: alert status ("message_opened"), support category (emergency, violence, crisis, victims, pregnancy).

## 7. Non-functional requirements
- Works on a phone screen first.
- Privacy: minimal data, EU region, no secrets in the repository.
- Login required for SOS contacts and saved course progress. Safety tips, Health, Help lines and Ask work without login. The Call 112 button is visible on every tab.

## 8. Evaluation checklist (per module)
- Correct: does it work as described?
- Complete: does it match this specification?
- Safe: no personal data in prompts; AI answers follow section 5.
- Reproducible: same prompt gives a similar result.
- Efficient: prompts and tokens used (logged in the table below).

## 9. Prompt and token log
| No. | Module | Prompt summary | Tokens or usage | Result and fixes |
|-----|--------|----------------|-----------------|------------------|
|  1  |    SOS | Read the spec and discuss options, no code | Included in the total below | Options compared, good questions asked |
| 2 | SOS | Change to plain HTML, CSS and JavaScript, update the spec | Included in the total below | Faster, no build step, spec updated |
| 3 | SOS step 1 | Build contacts: add, edit, delete, local storage | Total: 2.3k input, 13.1k output tokens, about $0.32 (Sonnet 5.5) | 12 automated checks passed, manual test passed |
| 4 | SOS step 2 | Build SOS button: 3-second countdown, Cancel, location, SMS link, Call 112 | about $0.40 12.2k output tokens (Sonnet 5.5) | Tested: location found, denied and timeout, copy, message edit after reload, no contacts: all passed |
| 5 | SOS step 3 | Make SOS button large, round and red; show no-contacts message under it; quieter Call 112 | about $0.20 (Sonnet 5.5), about 6k output tokens | Evaluated by eye: old look appeared until a hard reload (browser cache), then button, cancel message and Call 112 all correct |
| 6 | SOS step 4 | Add login with Firebase Authentication (sign up, log in, log out, clear error messages) | about $0.16 after restart (Sonnet 5.5), about 2.9k output tokens; cost before the restart not recorded | Tested in browser: before sign-up, login correctly said "Wrong email or password"; sign-up worked and showed the SOS screen with the user's email and Log out; user listed in Firebase Authentication |
| 7 | SOS step 5 | Move contacts from local storage to Firestore (users/{uid}/contacts); clear message if saving fails; button to copy old browser contacts; security rules so each user sees only their own data | Not recorded (/cost not run before the session ended) | Plan reviewed before coding (switched to manual mode first). Tested: contacts added, still there after reload, shown in Firestore under users/{uid}/contacts; rules published in the console. Second account test passed: a new account sees no contacts. Offline message covered by the automated tests |
| 8 | SOS wrap-up | Update this specification to match the app (sections 3, 6, 7) | Done in Claude chat with direct file access, not Claude Code | Spec now matches the code |
| 9 | Modules 2 to 6 | Build Safety tips, Learn (progress saved per user), Health, Help lines and Ask; tabs for all six modules; save an SOS history row (no location) | Done in Claude chat with direct file access, not Claude Code; tokens not shown there | 24 automated tests pass (13 old, 11 new); pages checked on a phone-sized screen with no errors; help line numbers checked against official websites |
| 10 | All modules | Look at teammates' branches (Timothy: SafeStride, Hussnain: HerShield AI) and take ideas without copying code: Quick exit button and Esc twice (from Timothy's Quick Exit), "near me" map links for police, hospital and pharmacy (from Hussnain's location page, without a map library or sharing location), a Sources list (from Timothy's citations), and a note that SOS does not call 112 (from Hussnain's safety banner) | Done in Claude chat with direct file access, not Claude Code | 25 automated tests pass; Quick exit checked in a test browser: Esc twice leaves the page |
| 11 | Design | Redesign the look: berry header with icon tabs, dark SOS card with a pulsing button, numbered tip cards, course progress bar, coloured topic chips on help lines, example questions in Ask, automatic dark mode | Done in Claude chat with direct file access, not Claude Code | 25 tests still pass; every tab checked on a phone-sized screen in light and dark mode with no errors |
| 12 | SOS tab | Take ideas from HerShield AI without copying code: welcome hero with privacy promise before login; after login a dashboard with contact and course counts and a status pill; a real "I'm safe" check-in that prepares a text for all contacts (HerShield only simulates it); Explore cards linking to the other modules | Done in Claude chat with direct file access, not Claude Code | 26 automated tests pass; logged-out and logged-in views checked on a phone-sized screen with no errors |
| 13 | All modules | Add a map of nearby help (Leaflet and OpenStreetMap), a new module 7 Tools (Safe walk timer, Fake call), a violet-to-rose colour scheme, a light/dark switch saved in the browser, and original illustrations (SVG) for the start page and every tab | Done in Claude chat with direct file access, not Claude Code | 29 automated tests pass; map, timer, fake call and theme switch tested in a browser with a simulated location (map tiles could not load in the test sandbox) |

Model changed from Opus to Sonnet to save usage. 96% of input tokens came from cache.

## 10. Open questions (answered)
- Which design is assigned to me by the instructor? **Answered:** my own design is allowed.
- Is React required, or is plain HTML, CSS and JavaScript acceptable? **Answered:** any technology is allowed.
- Which modules must be working in the prototype? **Answered:** any scope is allowed. Current scope: all six modules, with Ask as a simple helper until a real AI is connected.
