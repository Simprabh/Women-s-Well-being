# Women's Safety and Well-Being App (Vishwas, Claude branch)

A mobile-first web app with seven modules, built in plain HTML, CSS and JavaScript (no build step), with Firebase Authentication and Firestore (EU region). Built step by step with Claude; every prompt, its cost and how it was checked are logged in section 9 of [SPECIFICATION.md](SPECIFICATION.md).

## The seven modules

| Tab | Module | What it does | Login |
|-----|--------|--------------|-------|
| SOS | 1. Emergency SOS | Dashboard with contact and course counts and an "I'm safe" check-in message. Big SOS button with a 3-second countdown and Cancel, finds the location (up to 5 seconds), prepares a text message with a map link for the saved contacts. Add, edit and delete trusted contacts. | Yes |
| Safety tips | 2. Self-defence | Tips for six situations: walking alone, being followed, transport, dating, online, being attacked. | No |
| Learn | 3. Education | Four short courses; "Mark as done" saves progress for the user. | To save progress |
| Health | 4. Women's health | Six general topics, with sources. No diagnosis. | No |
| Help | 5. Support | Free help lines for Germany, India and the EU, filtered by topic, with Call buttons; a map of the nearest police stations, hospitals and pharmacies with directions (Leaflet and OpenStreetMap); "near me" buttons; sources. | No |
| Tools | 7. Safety tools (extra) | Safe walk timer that asks "Are you OK?" and starts the SOS if there is no answer; Fake call with ringtone and vibration. | No |
| Ask | 6. Assistant | Simple rule-based helper that answers from the app's content. Danger and self-harm words always get emergency and crisis numbers first. Not a real AI yet. | No |

On every tab: a **Call 112** bar at the bottom, a **Quick exit** button at the top (or press Esc twice), which leaves the app for a neutral page, and a light/dark switch (it follows the device until you choose). All pictures are original SVG illustrations in `app/img`.

## How to run it

1. Copy `app/firebase-config.example.js` to `app/firebase-config.js`. In Firebase, register a web app and paste its config values into the copy. `firebase-config.js` is in `.gitignore`, so it is never uploaded.
2. In Firebase, turn on Authentication with Email/Password, create Firestore in an EU region, and publish the rules from `firestore.rules`.
3. Start a local web server in the `app` folder, for example `python -m http.server 8000`, and open http://localhost:8000. (Opening `index.html` directly does not work, because the Firebase code loads as modules.)

With the example values still in place, the content tabs work and the SOS tab says that login is not set up.

## Data (Firestore)

Everything a user saves is stored under their own user id, and the security rules (`firestore.rules`) let a signed-in user read and write only their own data.

| Path | Role in the data model | Fields |
|------|------------------------|--------|
| `users/{uid}/contacts/{contactId}` | Dimension: emergency contacts | name, phone, createdAt |
| `users/{uid}/sosAlerts/{alertId}` | Fact: one row per SOS message opened | createdAt, status, contactCount, hasLocation (no coordinates are stored) |
| `users/{uid}/courseProgress/{courseId}` | Junction: user × course | done, doneAt |

Courses, help lines, safety tips and health topics are the same for every user, so they are kept in `app/content.js`. Reference values: alert status (`message_opened`) and support category (emergency, violence, crisis, victims, pregnancy).

## Files

| File | Purpose |
|------|---------|
| `app/index.html` | The page and all six tabs |
| `app/style.css` | Mobile-first styles |
| `app/app.js` | Module 1: contacts and SOS |
| `app/auth.js` | Login, logout; connects the Firestore stores after login |
| `app/contacts-store.js` | Contacts in Firestore, with a 10-second time limit |
| `app/account-store.js` | Course progress and SOS history in Firestore |
| `app/content.js` | Text and help line data for modules 2 to 5 |
| `app/modules.js` | Tabs, modules 2 to 6, Quick exit |
| `app/img/*.svg` | Original illustrations |
| `app/*.test.js` | Automated tests |
| `firestore.rules` | Database security rules |
| `SPECIFICATION.md` | Specification and prompt and token log |

## Tests

In the `app` folder run `node --test`. All 29 tests pass: contact checks, saving and failures, offline behaviour, SOS history, help line data, the helper's answers, nearby places and distances, the timers, and the Firestore paths.

## Limits and next steps

- A web page cannot send a text message by itself: the user presses Send in the messages app.
- Ask is not a real AI. Connecting one needs a Cloud Function that calls the Claude API, which needs the paid Firebase Blaze plan and an API key kept on the server.
- Next: Firebase Hosting, so the app works on a phone over HTTPS.

## Ideas from teammates

Quick exit and the sources list were inspired by Timothy's SafeStride branch. The "near me" help buttons, the SOS notice, the welcome hero, the dashboard and the safety check-in were inspired by Hussnain's HerShield AI (there the check-in is simulated; here it prepares a real message). The code here is written separately in this app's own style.
