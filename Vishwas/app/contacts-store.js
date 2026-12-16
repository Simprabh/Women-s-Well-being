// Step 5: trusted contacts in Firestore, at users/{uid}/contacts/{contactId}.
// "fs" is the Firestore Lite SDK. Lite does not queue writes while offline,
// so a save that cannot reach the server fails and we can say so.

const TIMEOUT_MS = 10000;

// Gives up waiting after timeoutMs. The request itself may still arrive later.
export function withTimeout(promise, timeoutMs) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('Timed out'), { code: 'timeout' })), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function createContactStore(fs, db, uid, timeoutMs = TIMEOUT_MS) {
  const contactDoc = (id) => fs.doc(db, 'users', uid, 'contacts', id);
  const data = ({ name, phone, createdAt }) => ({ name, phone, createdAt });

  return {
    // Returns the contacts in the order they were added.
    async load() {
      const snapshot = await withTimeout(fs.getDocs(fs.collection(db, 'users', uid, 'contacts')), timeoutMs);
      return snapshot.docs
        .map((d) => ({ id: d.id, ...data(d.data()) }))
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    },
    // Adds the contact, or replaces the one with the same id.
    save(contact) {
      return withTimeout(fs.setDoc(contactDoc(contact.id), data(contact)), timeoutMs);
    },
    remove(id) {
      return withTimeout(fs.deleteDoc(contactDoc(id)), timeoutMs);
    },
    // Saves several contacts in one step: all of them or none.
    saveMany(contacts) {
      const batch = fs.writeBatch(db);
      for (const contact of contacts) batch.set(contactDoc(contact.id), data(contact));
      return withTimeout(batch.commit(), timeoutMs);
    },
  };
}
