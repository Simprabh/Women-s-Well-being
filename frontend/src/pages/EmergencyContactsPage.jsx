
import React, { useState, useEffect } from "react";
import {
  UserPlus,
  Star,
  Trash2,
  Info,
  BellRing,
  Pencil,
  X,
} from "lucide-react";

import SOSButton from "../components/SOSButton";
import DashboardLayout from "../components/DashboardLayout";
import { contactsService } from "../services/contactsService";
import { useAuth } from "../context/AuthContext";

const emptyForm = {
  name: "",
  relationship: "",
  phoneNote: "",
  email: "",
  isPrimary: false,
};

export default function EmergencyContactsPage() {
  const { user } = useAuth();

  const [contacts, setContacts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [testBanner, setTestBanner] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [deleteId, setDeleteId] = useState(null);

  const [loadingContacts, setLoadingContacts] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Load contacts belonging to the signed-in user.
  useEffect(() => {
    if (!user?.uid) {
      setContacts([]);
      setLoadingContacts(false);
      return;
    }

    let active = true;

    const loadContacts = async () => {
      setLoadingContacts(true);
      setError("");

      try {
        const savedContacts = await contactsService.getAll(user.uid);

        if (active) {
          setContacts(savedContacts);
        }
      } catch (err) {
        if (active) {
          setError("Could not load contacts: " + err.message);
        }
      } finally {
        if (active) {
          setLoadingContacts(false);
        }
      }
    };

    loadContacts();

    return () => {
      active = false;
    };
  }, [user?.uid]);

  // Add a new contact or update an existing contact.
  const handleAdd = async (e) => {
    e.preventDefault();

    if (!form.name.trim() || !form.relationship.trim()) return;

    if (!user?.uid) {
      setError("Please sign in before saving contacts.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      let updatedContacts;

      if (editingId) {
        updatedContacts = await contactsService.update(
          user.uid,
          editingId,
          form
        );
      } else {
        updatedContacts = await contactsService.add(user.uid, form);
      }

      setContacts(updatedContacts);
      setForm(emptyForm);
      setEditingId(null);
      setDeleteId(null);
    } catch (err) {
      setError("Could not save contact: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Load a contact into the form for editing.
  const handleEdit = (contact) => {
    setForm({
      name: contact.name || "",
      relationship: contact.relationship || "",
      phoneNote: contact.phoneNote || "",
      email: contact.email || "",
      isPrimary: Boolean(contact.isPrimary),
    });

    setEditingId(contact.id);
    setDeleteId(null);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Cancel editing.
  const handleCancelEdit = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  // Confirm and delete a contact.
  const handleDelete = async (id) => {
    if (!user?.uid) return;

    setSaving(true);
    setError("");

    try {
      const updatedContacts = await contactsService.remove(user.uid, id);

      setContacts(updatedContacts);
      setDeleteId(null);

      if (editingId === id) {
        handleCancelEdit();
      }
    } catch (err) {
      setError("Could not delete contact: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Set a contact as primary.
  const handlePrimary = async (id) => {
    if (!user?.uid) return;

    setSaving(true);
    setError("");

    try {
      const updatedContacts = await contactsService.setPrimary(
        user.uid,
        id
      );

      setContacts(updatedContacts);
    } catch (err) {
      setError("Could not update primary contact: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Demo check-in only.
  const handleSimulatePreview = (contact) => {
    setTestBanner(
      `Demo Preview Only: Prepared check-in card for ${contact.name} (${contact.relationship}). No real phone call or SMS was placed.`
    );
  };

  return (
    <DashboardLayout
      title="Emergency & Trusted Contacts"
      subtitle="Organize your trusted support circle. Contacts are stored in your own Firebase account."
    >
      <div className="space-y-6">
        <SOSButton />

        <div className="bg-brand-50 border border-brand-200 rounded-2xl p-4 flex items-start gap-3 text-sm text-navy-800">
          <Info className="w-5 h-5 text-brand-700 shrink-0 mt-0.5" />
          <p>
            <strong>Important:</strong> HerShield AI does not initiate real
            emergency calls or messages. Contact your local emergency services
            directly if you need immediate assistance.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {testBanner && (
          <div className="bg-navy-900 text-white rounded-2xl p-4 text-sm flex items-center justify-between gap-4">
            <span>{testBanner}</span>
            <button
              onClick={() => setTestBanner("")}
              className="text-xs px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Add or Edit Contact Form */}
          <form
            onSubmit={handleAdd}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 h-fit"
          >
            <h2 className="font-bold text-lg text-navy-900 flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-brand-700" />
              {editingId ? "Edit Trusted Contact" : "Add Trusted Contact"}
            </h2>

            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) =>
                  setForm({ ...form, name: e.target.value })
                }
                placeholder="e.g., Sarah Jenkins"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-1">
                Relationship *
              </label>
              <input
                type="text"
                required
                value={form.relationship}
                onChange={(e) =>
                  setForm({ ...form, relationship: e.target.value })
                }
                placeholder="Sister, Friend, Mentor..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-1">
                Phone Reference (Informational)
              </label>
              <input
                type="text"
                value={form.phoneNote}
                onChange={(e) =>
                  setForm({ ...form, phoneNote: e.target.value })
                }
                placeholder="+1 (555) 000-0000"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-1">
                Email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm({ ...form, email: e.target.value })
                }
                placeholder="contact@example.com"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-navy-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPrimary}
                onChange={(e) =>
                  setForm({ ...form, isPrimary: e.target.checked })
                }
                className="rounded text-brand-700 focus:ring-brand-500"
              />
              Set as primary trusted contact
            </label>

            <button
              type="submit"
              disabled={saving || loadingContacts}
              className="w-full py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-50 text-white text-sm font-semibold transition"
            >
              {saving
                ? "Saving..."
                : editingId
                ? "Update Contact"
                : "Save Contact"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="w-full py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50"
              >
                <X className="w-4 h-4 inline mr-1" />
                Cancel Editing
              </button>
            )}
          </form>

          {/* Contact List */}
          <div className="lg:col-span-7 space-y-4">
            {loadingContacts ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
                Loading your trusted contacts...
              </div>
            ) : contacts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
                No contacts added yet. Use the form to add a trusted person.
              </div>
            ) : (
              contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-navy-900">
                        {contact.name}
                      </h3>

                      {contact.isPrimary && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-brand-100 text-brand-800">
                          Primary
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-slate-600">
                      {contact.relationship}
                    </p>

                    {contact.phoneNote && (
                      <p className="text-xs text-slate-500 mt-1">
                        {contact.phoneNote}
                      </p>
                    )}

                    {contact.email && (
                      <p className="text-xs text-slate-500">
                        {contact.email}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSimulatePreview(contact)}
                      className="px-3 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-800 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      Simulate Check-In
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEdit(contact)}
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-brand-700"
                      title="Edit contact"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    {!contact.isPrimary && (
                      <button
                        type="button"
                        onClick={() => handlePrimary(contact.id)}
                        disabled={saving}
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-brand-700 disabled:opacity-50"
                        title="Make primary"
                      >
                        <Star className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteId(contact.id)}
                      disabled={saving}
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-red-600 disabled:opacity-50"
                      title="Delete contact"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Delete Confirmation */}
                  {deleteId === contact.id && (
                    <div className="w-full bg-red-50 border border-red-200 rounded-xl p-4">
                      <p className="text-sm text-red-800 font-semibold mb-3">
                        Are you sure you want to delete {contact.name}?
                      </p>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleDelete(contact.id)}
                          disabled={saving}
                          className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
                        >
                          Yes, Delete
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteId(null)}
                          className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
