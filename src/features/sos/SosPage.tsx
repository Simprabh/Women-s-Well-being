import { useState, type FormEvent } from 'react';
import { Phone, Plus, RotateCcw, ShieldAlert, Trash2 } from 'lucide-react';
import { PLACEHOLDER_EMERGENCY_CONTACTS } from '../../data/day1Placeholders';
import type { EmergencyContactPlaceholder } from '../../types/safestride';
import { NoticeBanner } from '../../components/common/NoticeBanner';

export function SosPage() {
  const [demoTriggeredAt, setDemoTriggeredAt] = useState<string | null>(null);
  const [contacts, setContacts] = useState<EmergencyContactPlaceholder[]>(
    PLACEHOLDER_EMERGENCY_CONTACTS
  );
  const [newName, setNewName] = useState('');
  const [newRelationship, setNewRelationship] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const handleTriggerDemoSos = () => {
    setDemoTriggeredAt(new Date().toLocaleTimeString());
  };

  const handleResetDemo = () => {
    setDemoTriggeredAt(null);
  };

  const handleAddContactPreview = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) {
      setFormNotice('Please provide both a contact name and phone number.');
      return;
    }
    const created: EmergencyContactPlaceholder = {
      id: `demo-${Date.now()}`,
      name: `${newName.trim()} (Session Preview)`,
      relationship: newRelationship.trim() || 'Trusted Contact',
      phone: newPhone.trim(),
      email: 'preview@example.test',
      priority: contacts.length + 1,
      isFictionalPlaceholder: true,
    };
    setContacts((prev) => [...prev, created]);
    setNewName('');
    setNewRelationship('');
    setNewPhone('');
    setFormNotice(
      'Added to Day 1 local preview only. Persistent storage in PostgreSQL will be added on Day 4.'
    );
  };

  const handleRemovePreview = (id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <div className="space-y-6">
      <NoticeBanner variant="demo-sos" title="Demonstration Mode Only — No Real Alerts Sent">
        This Emergency SOS page operates strictly in Demonstration Mode. Triggering the SOS
        button does <strong>not</strong> contact emergency responders, send SMS messages,
        or store precise GPS coordinates. For real emergencies, call your local emergency
        number directly.
      </NoticeBanner>

      {/* SOS Action Panel */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 flex flex-col items-center text-center space-y-5">
        <div className="space-y-1.5 max-w-xl">
          <p className="text-xs font-semibold text-[#DC2626]">
            Demonstration Mode · Non-Live Dispatch
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
            Emergency SOS Trigger
          </h1>
          <p className="text-sm text-[#475569]">
            Preview how a single tap prepares an emergency alert summary for your trusted
            contacts without transmitting personal location data.
          </p>
        </div>

        <button
          type="button"
          onClick={handleTriggerDemoSos}
          className="w-44 h-44 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.98] text-white shadow-lg flex flex-col items-center justify-center gap-2 transition-all cursor-pointer focus-visible:ring-4 focus-visible:ring-red-300"
        >
          <ShieldAlert className="w-10 h-10" aria-hidden="true" />
          <span className="text-lg font-bold tracking-tight">SOS DEMO</span>
          <span className="text-xs text-red-100">Tap to simulate</span>
        </button>

        {demoTriggeredAt && (
          <div className="w-full max-w-xl rounded-xl border border-red-200 bg-red-50/70 p-4 text-left space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#B91C1C]">
                Simulated Alert Prepared (No Message Dispatched)
              </p>
              <span className="text-xs font-mono text-[#475569] tabular-nums">
                {demoTriggeredAt}
              </span>
            </div>
            <p className="text-sm text-[#334155]">
              Preview payload prepared for {contacts.length} sample contact(s). Precise GPS
              coordinates are intentionally omitted under Safestride&apos;s privacy defaults.
            </p>
            <div className="rounded-lg bg-white border border-red-200 p-3 font-mono text-xs text-[#334155] space-y-1">
              <p className="font-semibold text-[#101A33]">Simulated Alert Preview:</p>
              <p>
                &quot;[DEMO ONLY] Safestride check-in alert triggered at {demoTriggeredAt}.
                Recipients: {contacts.map((c) => c.name).join(', ') || 'None selected'}.
                Location: Omitted by privacy default.&quot;
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-white text-xs font-semibold text-[#101A33] hover:bg-red-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Demonstration State
            </button>
          </div>
        )}
      </section>

      {/* Emergency Contacts Section */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#101A33]">Emergency Contacts</h2>
            <p className="text-sm text-[#475569]">
              Showing clearly labelled fictional placeholder contacts for Day 1 UI review.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-[#5B4B9E] tabular-nums">
              {contacts.length} / 5 slots (preview)
            </span>
            <button
              type="button"
              onClick={() => {
                setContacts(PLACEHOLDER_EMERGENCY_CONTACTS);
                setFormNotice('Restored fictional sample contacts.');
              }}
              className="px-3 py-1.5 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#101A33] hover:bg-[#F8F6FC] cursor-pointer"
            >
              Restore Samples
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#EFEBF9] border border-[#EFEBF9] rounded-xl">
          {contacts.map((contact) => (
            <div
              key={contact.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-mono text-xs text-[#5B4B9E] tabular-nums">
                    Priority {contact.priority}
                  </span>
                  <span className="text-[#CBD5E1]" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-semibold text-[#101A33]">{contact.name}</span>
                  <span className="text-[#CBD5E1]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#475569]">{contact.relationship}</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569] font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-[#5B4B9E]" aria-hidden="true" />
                    {contact.phone}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{contact.email}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleRemovePreview(contact.id)}
                aria-label={`Remove ${contact.name} from preview`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#475569] hover:text-[#B91C1C] hover:border-red-200 self-start sm:self-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Remove
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddContactPreview}
          className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 space-y-4"
        >
          <h3 className="text-sm font-semibold text-[#101A33]">
            Add Contact (Day 1 Local UI Preview)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Contact full name"
              aria-label="Contact full name"
              className="rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none"
            />
            <input
              type="text"
              value={newRelationship}
              onChange={(e) => setNewRelationship(e.target.value)}
              placeholder="Relationship (e.g. Sister)"
              aria-label="Relationship"
              className="rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none"
            />
            <input
              type="tel"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Sample phone number"
              aria-label="Sample phone number"
              className="rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none"
            />
          </div>
          {formNotice && <p className="text-xs text-[#475569]">{formNotice}</p>}
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#101A33] text-white text-sm font-medium hover:bg-[#1A294D] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add to Preview List
          </button>
        </form>
      </section>
    </div>
  );
}
