# Specification: Women's Safety and Well-Being App (Vishwas, Claude branch)

Status: draft v0.1. Prompts given to Claude are stored in section 9 and evolve into this specification.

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

## 4. Modules (same six for the whole team)
1. **Emergency SOS:** one large button; sends a prefilled message with a map link to the saved emergency contacts; user can add, edit and delete contacts.
2. **Self-defence:** short guides and tips, grouped by situation.
3. **Education:** courses and articles on rights, safety and awareness; progress per user.
4. **Women's Health:** general health information articles; no diagnosis.
5. **Support (violence against women):** list of helplines and organisations by country and category.
6. **AI Assistant:** chat that answers questions about the topics above.

## 5. AI Assistant safety rules
- No medical or legal diagnosis; say clearly that it is not a professional.
- Always show emergency and helpline numbers when a user describes danger.
- Keep answers short and in simple language.
- Do not store more personal data than needed.

## 6. Data (Firestore collections)
users (each user has a contacts subcollection: users/{uid}/contacts), sos_alerts, courses, user_courses (junction), support_resources, ai_chats.
Security rules (firestore.rules): a signed-in user can read and write only their own users/{uid} data; everything else is denied.
Reference values: alert status, support category.

## 7. Non-functional requirements
- Works on a phone screen first.
- Privacy: minimal data, EU region, no secrets in the repository.
- Login required for SOS contacts and AI chat. The Call 112 button works without login.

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
| 7 | SOS step 5 | Move contacts from local storage to Firestore (users/{uid}/contacts); clear message if saving fails; button to copy old browser contacts; security rules so each user sees only their own data | Not recorded (/cost not run before the session ended) | Plan reviewed before coding (switched to manual mode first). Tested: contacts added, still there after reload, shown in Firestore under users/{uid}/contacts; rules published in the console. Still to test: second account sees no contacts, offline message |
| 8 | SOS wrap-up | Update this specification to match the app (sections 3, 6, 7) | Done in Claude chat with direct file access, not Claude Code | Spec now matches the code |

Model changed from Opus to Sonnet to save usage. 96% of input tokens came from cache.

## 10. Open questions (answered)
- Which design is assigned to me by the instructor? **Answered:** my own design is allowed.
- Is React required, or is plain HTML, CSS and JavaScript acceptable? **Answered:** any technology is allowed.
- Which modules must be working in the prototype? **Answered:** any scope is allowed. Current scope: Emergency SOS with contacts first.
