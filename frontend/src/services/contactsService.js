
import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";

import { db } from "../firebase/config";

// Each user's contacts are stored in their own Firestore collection.
const getContactsCollection = (userId) =>
  collection(db, "users", userId, "contacts");

export const contactsService = {
  // Get all contacts belonging to one user.
  async getAll(userId) {
    const snapshot = await getDocs(getContactsCollection(userId));

    return snapshot.docs.map((document) => ({
      id: document.id,
      ...document.data(),
    }));
  },

  // Add a new contact.
  async add(userId, contact) {
    const contacts = await this.getAll(userId);
    const batch = writeBatch(db);

    // If this contact is primary, remove primary status from others.
    if (contact.isPrimary) {
      contacts.forEach((existingContact) => {
        batch.update(
          doc(db, "users", userId, "contacts", existingContact.id),
          { isPrimary: false }
        );
      });
    }

    const newContactRef = doc(getContactsCollection(userId));

    batch.set(newContactRef, {
      ...contact,
      createdAt: new Date(),
    });

    await batch.commit();

    return this.getAll(userId);
  },

  // Update an existing contact.
  async update(userId, id, contact) {
    const contacts = await this.getAll(userId);
    const batch = writeBatch(db);

    if (contact.isPrimary) {
      contacts.forEach((existingContact) => {
        batch.update(
          doc(db, "users", userId, "contacts", existingContact.id),
          { isPrimary: existingContact.id === id }
        );
      });
    }

    batch.set(
      doc(db, "users", userId, "contacts", id),
      contact,
      { merge: true }
    );

    await batch.commit();

    return this.getAll(userId);
  },

  // Delete a contact.
  async remove(userId, id) {
    await deleteDoc(
      doc(db, "users", userId, "contacts", id)
    );

    return this.getAll(userId);
  },

  // Make one contact the primary contact.
  async setPrimary(userId, id) {
    const contacts = await this.getAll(userId);
    const batch = writeBatch(db);

    contacts.forEach((contact) => {
      batch.update(
        doc(db, "users", userId, "contacts", contact.id),
        { isPrimary: contact.id === id }
      );
    });

    await batch.commit();

    return this.getAll(userId);
  },
};
