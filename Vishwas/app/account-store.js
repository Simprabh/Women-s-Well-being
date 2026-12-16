// Module 3 and SOS history, stored under the logged-in user like the contacts:
//   users/{uid}/courseProgress/{courseId}  which courses the user finished (junction: user x course)
//   users/{uid}/sosAlerts/{alertId}        one row per SOS message opened (fact table)
// The security rules in firestore.rules already allow only the user's own data.
import { withTimeout } from './contacts-store.js';

const TIMEOUT_MS = 10000;

export function createProgressStore(fs, db, uid, timeoutMs = TIMEOUT_MS) {
  const courseDoc = (courseId) => fs.doc(db, 'users', uid, 'courseProgress', courseId);
  return {
    // Returns a Set with the ids of finished courses.
    async load() {
      const snapshot = await withTimeout(fs.getDocs(fs.collection(db, 'users', uid, 'courseProgress')), timeoutMs);
      return new Set(snapshot.docs.filter((d) => d.data().done === true).map((d) => d.id));
    },
    setDone(courseId, done) {
      const request = done
        ? fs.setDoc(courseDoc(courseId), { done: true, doneAt: Date.now() })
        : fs.deleteDoc(courseDoc(courseId));
      return withTimeout(request, timeoutMs);
    },
  };
}

// Alert status is a reference value. "message_opened" means the user opened
// the message app; the app cannot know whether the message was really sent.
export const ALERT_STATUS = { opened: 'message_opened' };

export function createAlertLog(fs, db, uid, timeoutMs = TIMEOUT_MS) {
  return {
    // Saves only counts and yes/no values, never the location itself (privacy).
    add({ contactCount, hasLocation }) {
      const alert = { createdAt: Date.now(), status: ALERT_STATUS.opened, contactCount, hasLocation };
      return withTimeout(fs.addDoc(fs.collection(db, 'users', uid, 'sosAlerts'), alert), timeoutMs);
    },
  };
}
