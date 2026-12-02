import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { useAuth } from '../../context/AuthContext';
import type {
  CoarseAreaLabel,
  EmergencyContact,
  SosEventRecord,
  SosEventStatus,
} from '../../types/safestride';

const MAX_CONTACTS = 5;

const PERMITTED_AREA_LABELS: { value: CoarseAreaLabel; label: string }[] = [
  { value: 'Demo Mode - Omitted', label: 'Demo Mode - Omitted (Privacy Default)' },
  { value: 'Demo Mode - Campus Sample Zone', label: 'Demo Mode - Campus Sample Zone' },
  {
    value: 'Demo Mode - Residential Sample Zone',
    label: 'Demo Mode - Residential Sample Zone',
  },
  { value: 'Demo Mode - Transit Sample Zone', label: 'Demo Mode - Transit Sample Zone' },
];

const PHONE_REGEX = /^[+0-9 ()-]{6,30}$/;
const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function formatTimestamp(iso: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getNextAvailablePriority(contacts: EmergencyContact[]): number {
  const used = new Set(contacts.map((c) => c.priority_order));
  for (let p = 1; p <= MAX_CONTACTS; p += 1) {
    if (!used.has(p)) return p;
  }
  return 1;
}

export function SosPage() {
  const { session, handleSessionExpired } = useAuth();

  // Remote data state
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [events, setEvents] = useState<SosEventRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  // SOS Trigger & lifecycle state
  const [selectedAreaLabel, setSelectedAreaLabel] =
    useState<CoarseAreaLabel>('Demo Mode - Omitted');
  const [triggeringSos, setTriggeringSos] = useState(false);
  const [updatingEventId, setUpdatingEventId] = useState<string | null>(null);
  const [sosActionMessage, setSosActionMessage] = useState<string | null>(null);
  const [sosActionWarning, setSosActionWarning] = useState<string | null>(null);
  const [sosActionError, setSosActionError] = useState<string | null>(null);

  // Emergency Contact Form (Create / Edit) state
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [contactName, setContactName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [priorityOrder, setPriorityOrder] = useState<number>(1);
  const [contactActive, setContactActive] = useState(true);
  const [savingContact, setSavingContact] = useState(false);
  const [togglingContactId, setTogglingContactId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingContactId, setDeletingContactId] = useState<string | null>(null);
  const [contactFormError, setContactFormError] = useState<string | null>(null);
  const [contactFormSuccess, setContactFormSuccess] = useState<string | null>(null);
  const editingContactIdRef = useRef<string | null>(null);
  editingContactIdRef.current = editingContactId;

  const activeContacts = useMemo(
    () => contacts.filter((c) => c.is_active),
    [contacts]
  );

  const activeSosEvent = useMemo(
    () => events.find((ev) => ev.status === 'active') ?? null,
    [events]
  );

  const fetchSosWorkspace = useCallback(async () => {
    if (!session?.access_token) {
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    setPageError(null);

    try {
      const headers = {
        Authorization: `Bearer ${session.access_token}`,
      };

      const [contactsRes, eventsRes] = await Promise.all([
        fetch('/api/contacts', { headers }),
        fetch('/api/sos/events', { headers }),
      ]);

      if (contactsRes.status === 401 || eventsRes.status === 401) {
        await handleSessionExpired();
        return;
      }

      const contactsPayload = (await contactsRes.json().catch(() => null)) as
        | { contacts?: EmergencyContact[]; error?: string }
        | null;
      const eventsPayload = (await eventsRes.json().catch(() => null)) as
        | { events?: SosEventRecord[]; error?: string }
        | null;

      if (!contactsRes.ok) {
        setPageError(
          contactsPayload?.error || 'Unable to load emergency contacts from PostgreSQL.'
        );
      } else {
        const fetchedContacts = contactsPayload?.contacts ?? [];
        setContacts(fetchedContacts);
        setPriorityOrder((prev) => {
          if (editingContactIdRef.current) return prev;
          return getNextAvailablePriority(fetchedContacts);
        });
      }

      if (!eventsRes.ok) {
        setPageError(
          (prev) =>
            prev ||
            eventsPayload?.error ||
            'Unable to load SOS event history from PostgreSQL.'
        );
      } else {
        setEvents(eventsPayload?.events ?? []);
      }
    } catch {
      setPageError('Network error while loading your SOS workspace.');
    } finally {
      setLoadingData(false);
    }
  }, [handleSessionExpired, session?.access_token]);

  useEffect(() => {
    void fetchSosWorkspace();
  }, [fetchSosWorkspace]);

  const resetContactForm = (updatedContacts: EmergencyContact[]) => {
    setEditingContactId(null);
    setContactName('');
    setRelationship('');
    setPhoneNumber('');
    setContactEmail('');
    setPriorityOrder(getNextAvailablePriority(updatedContacts));
    setContactActive(true);
  };

  const handleStartEditContact = (contact: EmergencyContact) => {
    setEditingContactId(contact.id);
    setContactName(contact.contact_name);
    setRelationship(contact.relationship);
    setPhoneNumber(contact.phone_number);
    setContactEmail(contact.email ?? '');
    setPriorityOrder(contact.priority_order);
    setContactActive(contact.is_active);
    setContactFormError(null);
    setContactFormSuccess(null);
    setConfirmDeleteId(null);
  };

  const handleCancelEdit = () => {
    resetContactForm(contacts);
    setContactFormError(null);
  };

  const validateContactForm = (): string | null => {
    const trimmedName = contactName.trim().replace(/\s+/g, ' ');
    const trimmedRel = relationship.trim().replace(/\s+/g, ' ');
    const trimmedPhone = phoneNumber.trim().replace(/\s+/g, ' ');
    const trimmedEmail = contactEmail.trim();

    if (!trimmedName || trimmedName.length > 120) {
      return 'Contact name is required (1–120 characters).';
    }
    if (!trimmedRel || trimmedRel.length > 60) {
      return 'Relationship is required (1–60 characters).';
    }
    if (!PHONE_REGEX.test(trimmedPhone)) {
      return 'Phone number must be 6–30 characters using digits, spaces, +, -, or parentheses.';
    }
    const digitCount = trimmedPhone.replace(/\D/g, '').length;
    if (digitCount < 6 || digitCount > 20) {
      return 'Phone number must include between 6 and 20 digits.';
    }
    if (trimmedEmail && (trimmedEmail.length > 255 || !EMAIL_REGEX.test(trimmedEmail))) {
      return 'Optional email address format is invalid.';
    }
    if (!Number.isInteger(priorityOrder) || priorityOrder < 1 || priorityOrder > MAX_CONTACTS) {
      return 'Priority position must be between 1 and 5.';
    }
    if (!editingContactId && contacts.length >= MAX_CONTACTS) {
      return 'Maximum of 5 emergency contact slots reached.';
    }
    const conflicting = contacts.find(
      (c) => c.priority_order === priorityOrder && c.id !== editingContactId
    );
    if (conflicting) {
      return `Priority position ${priorityOrder} is already assigned to ${conflicting.contact_name}.`;
    }
    return null;
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!session?.access_token || savingContact) return;

    setContactFormError(null);
    setContactFormSuccess(null);

    const validationError = validateContactForm();
    if (validationError) {
      setContactFormError(validationError);
      return;
    }

    setSavingContact(true);
    try {
      const payload = {
        contact_name: contactName.trim().replace(/\s+/g, ' '),
        relationship: relationship.trim().replace(/\s+/g, ' '),
        phone_number: phoneNumber.trim().replace(/\s+/g, ' '),
        email: contactEmail.trim() ? contactEmail.trim().toLowerCase() : null,
        priority_order: priorityOrder,
        is_active: contactActive,
      };

      const isEditing = Boolean(editingContactId);
      const url = isEditing ? `/api/contacts/${editingContactId}` : '/api/contacts';
      const method = isEditing ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.status === 401) {
        await handleSessionExpired();
        return;
      }

      const data = (await response.json().catch(() => null)) as
        | { contact?: EmergencyContact; error?: string }
        | null;

      if (!response.ok || !data?.contact) {
        setContactFormError(data?.error || 'Unable to save emergency contact.');
        return;
      }

      const savedContact = data.contact;
      const nextContacts = (
        isEditing
          ? contacts.map((c) => (c.id === savedContact.id ? savedContact : c))
          : [...contacts, savedContact]
      ).sort((a, b) => a.priority_order - b.priority_order);

      setContacts(nextContacts);
      resetContactForm(nextContacts);
      setContactFormSuccess(
        isEditing
          ? `Updated ${savedContact.contact_name}.`
          : `Added ${savedContact.contact_name} to priority slot ${savedContact.priority_order}.`
      );
    } catch {
      setContactFormError('Network error while saving emergency contact.');
    } finally {
      setSavingContact(false);
    }
  };

  const handleToggleContactActive = async (contact: EmergencyContact) => {
    if (!session?.access_token || togglingContactId) return;

    setTogglingContactId(contact.id);
    setContactFormError(null);
    setContactFormSuccess(null);

    try {
      const response = await fetch(`/api/contacts/${contact.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ is_active: !contact.is_active }),
      });

      if (response.status === 401) {
        await handleSessionExpired();
        return;
      }

      const data = (await response.json().catch(() => null)) as
        | { contact?: EmergencyContact; error?: string }
        | null;

      if (!response.ok || !data?.contact) {
        setContactFormError(data?.error || 'Unable to update contact active status.');
        return;
      }

      const updated = data.contact;
      setContacts((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      if (editingContactId === updated.id) {
        setContactActive(updated.is_active);
      }
      setContactFormSuccess(
        `${updated.contact_name} is now ${updated.is_active ? 'active' : 'inactive'} for SOS simulation.`
      );
    } catch {
      setContactFormError('Network error while updating contact status.');
    } finally {
      setTogglingContactId(null);
    }
  };

  const handleDeleteContact = async (contact: EmergencyContact) => {
    if (!session?.access_token || deletingContactId) return;

    setDeletingContactId(contact.id);
    setContactFormError(null);
    setContactFormSuccess(null);

    try {
      const response = await fetch(`/api/contacts/${contact.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (response.status === 401) {
        await handleSessionExpired();
        return;
      }

      const data = (await response.json().catch(() => null)) as
        | { deletedId?: string; error?: string }
        | null;

      if (!response.ok) {
        setContactFormError(data?.error || 'Unable to delete emergency contact.');
        return;
      }

      const remaining = contacts.filter((c) => c.id !== contact.id);
      setContacts(remaining);
      setConfirmDeleteId(null);
      if (editingContactId === contact.id) {
        resetContactForm(remaining);
      } else {
        setPriorityOrder((prev) =>
          editingContactId ? prev : getNextAvailablePriority(remaining)
        );
      }
      // Refresh SOS events so cascaded notification deletions reflect accurately
      setEvents((prev) =>
        prev.map((ev) => ({
          ...ev,
          notifications: ev.notifications.filter((n) => n.contact_id !== contact.id),
        }))
      );
      setContactFormSuccess(
        `Deleted ${contact.contact_name} and any associated simulated notification records.`
      );
    } catch {
      setContactFormError('Network error while deleting emergency contact.');
    } finally {
      setDeletingContactId(null);
    }
  };

  const handleTriggerDemoSos = async () => {
    if (!session?.access_token || triggeringSos || activeSosEvent) return;

    setTriggeringSos(true);
    setSosActionMessage(null);
    setSosActionWarning(null);
    setSosActionError(null);

    try {
      const response = await fetch('/api/sos/trigger', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          coarse_area_label: selectedAreaLabel,
        }),
      });

      if (response.status === 401) {
        await handleSessionExpired();
        return;
      }

      const data = (await response.json().catch(() => null)) as
        | {
            event?: SosEventRecord;
            activeContactCount?: number;
            warning?: string | null;
            error?: string;
            code?: string;
          }
        | null;

      if (!response.ok || !data?.event) {
        if (response.status === 503 || data?.code === 'SOS_MIGRATION_NOT_INSTALLED') {
          setSosActionWarning(
            data?.error ||
              'Demonstration SOS triggering is temporarily unavailable because the required database RPC (fn_trigger_demo_sos) could not be reached. Emergency contacts and SOS history remain available.'
          );
          return;
        }

        setSosActionError(
          data?.error || 'Unable to record demonstration SOS event.'
        );
        if (response.status === 409) {
          void fetchSosWorkspace();
        }
        return;
      }

      const createdEvent = data.event;
      setEvents((prev) => [createdEvent, ...prev.filter((e) => e.id !== createdEvent.id)]);

      if (data.warning) {
        setSosActionWarning(data.warning);
      } else {
        setSosActionMessage(
          `Demonstration SOS recorded with ${createdEvent.notifications.length} simulated notification(s). No real emergency alert or SMS/email was sent.`
        );
      }
    } catch {
      setSosActionError('Network error while recording demonstration SOS event.');
    } finally {
      setTriggeringSos(false);
    }
  };

  const handleUpdateSosStatus = async (
    eventId: string,
    nextStatus: Extract<SosEventStatus, 'resolved' | 'cancelled'>
  ) => {
    if (!session?.access_token || updatingEventId) return;

    setUpdatingEventId(eventId);
    setSosActionError(null);
    setSosActionMessage(null);
    setSosActionWarning(null);

    try {
      const response = await fetch(`/api/sos/events/${eventId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (response.status === 401) {
        await handleSessionExpired();
        return;
      }

      const data = (await response.json().catch(() => null)) as
        | { event?: SosEventRecord; error?: string }
        | null;

      if (!response.ok || !data?.event) {
        setSosActionError(data?.error || `Unable to mark SOS event as ${nextStatus}.`);
        return;
      }

      const updatedEvent = data.event;
      setEvents((prev) =>
        prev.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev))
      );
      setSosActionMessage(
        `Demonstration SOS event marked as ${updatedEvent.status} at ${formatTimestamp(
          updatedEvent.resolved_at
        )}.`
      );
    } catch {
      setSosActionError('Network error while updating SOS event status.');
    } finally {
      setUpdatingEventId(null);
    }
  };

  return (
    <div className="space-y-6">
      <NoticeBanner variant="demo-sos" title="Demonstration Mode Only — No Real Alerts Sent">
        This Emergency SOS workspace operates strictly in Demonstration Mode. Triggering the
        SOS button records simulated database entries only—it does <strong>not</strong>{' '}
        contact emergency responders, request device GPS permissions, store precise
        coordinates, or send real SMS/email messages. For real emergencies, call your local
        emergency number directly.
      </NoticeBanner>

      {pageError && (
        <NoticeBanner variant="demo-sos" title="Workspace Sync Issue">
          {pageError}
        </NoticeBanner>
      )}

      {/* SOS Action Panel */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 flex flex-col items-center text-center space-y-5">
        <div className="w-full flex items-center justify-end">
          <button
            type="button"
            disabled={loadingData}
            onClick={() => void fetchSosWorkspace()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD5F2] text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Data</span>
          </button>
        </div>

        <div className="space-y-1.5 max-w-xl">
          <p className="text-xs font-semibold text-[#DC2626]">
            Demonstration Mode · Non-Live Dispatch
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
            Emergency SOS Trigger
          </h1>
          <p className="text-sm text-[#475569]">
            Create a simulated SOS event in PostgreSQL and generate simulated notification
            previews for your active emergency contacts without collecting GPS coordinates.
          </p>
        </div>

        {/* Permitted Demonstration Area Label */}
        <div className="w-full max-w-md text-left space-y-1.5">
          <label
            htmlFor="sos-area-label"
            className="block text-xs font-semibold text-[#101A33]"
          >
            Permitted Demonstration Area Label (No GPS Used)
          </label>
          <select
            id="sos-area-label"
            disabled={triggeringSos || Boolean(activeSosEvent)}
            value={selectedAreaLabel}
            onChange={(e) => setSelectedAreaLabel(e.target.value as CoarseAreaLabel)}
            className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] focus:border-[#5B4B9E] focus:outline-none disabled:bg-[#F8F6FC]"
          >
            {PERMITTED_AREA_LABELS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        {!loadingData && activeContacts.length === 0 && (
          <div
            role="status"
            className="w-full max-w-xl rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-left flex items-start gap-2.5 text-xs sm:text-sm text-[#92400E]"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
            <span>
              You currently have <strong>0 active emergency contacts</strong>. Triggering Demo
              SOS will record an active demonstration event, but{' '}
              <strong>no simulated contact notifications can be generated</strong> until you
              add or activate at least one contact below.
            </span>
          </div>
        )}

        <button
          type="button"
          disabled={loadingData || triggeringSos || Boolean(activeSosEvent)}
          onClick={() => void handleTriggerDemoSos()}
          className="w-44 h-44 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.98] disabled:bg-red-300 disabled:cursor-not-allowed text-white shadow-lg flex flex-col items-center justify-center gap-2 transition-all cursor-pointer focus-visible:ring-4 focus-visible:ring-red-300"
        >
          {triggeringSos ? (
            <Loader2 className="w-10 h-10 animate-spin" aria-hidden="true" />
          ) : (
            <ShieldAlert className="w-10 h-10" aria-hidden="true" />
          )}
          <span className="text-lg font-bold tracking-tight">
            {triggeringSos ? 'RECORDING...' : 'SOS DEMO'}
          </span>
          <span className="text-xs text-red-100">
            {activeSosEvent
              ? 'Active demo in progress'
              : triggeringSos
                ? 'Saving to PostgreSQL'
                : 'Tap to simulate'}
          </span>
        </button>

        {sosActionError && (
          <p role="alert" className="text-sm font-medium text-[#B91C1C] max-w-xl">
            {sosActionError}
          </p>
        )}

        {sosActionWarning && (
          <div
            role="status"
            className="w-full max-w-xl rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-left text-sm text-[#92400E]"
          >
            {sosActionWarning}
          </div>
        )}

        {sosActionMessage && (
          <p role="status" className="text-sm font-medium text-[#5B4B9E] max-w-xl">
            {sosActionMessage}
          </p>
        )}

        {activeSosEvent && (
          <div className="w-full max-w-xl rounded-xl border border-red-200 bg-red-50/70 p-4 sm:p-5 text-left space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#B91C1C]">
                  Active Demonstration SOS Event (Simulated Only)
                </p>
                <p className="text-xs text-[#475569]">
                  Area Label: <span className="font-medium">{activeSosEvent.coarse_area_label}</span>
                </p>
              </div>
              <span className="text-xs font-mono text-[#475569] tabular-nums">
                {formatTimestamp(activeSosEvent.triggered_at)}
              </span>
            </div>

            <div className="rounded-lg bg-white border border-red-200 p-3 space-y-2">
              <p className="text-xs font-semibold text-[#101A33]">
                Simulated Notifications ({activeSosEvent.notifications.length}) — channel:
                demo_preview · delivery_status: simulated
              </p>
              {activeSosEvent.notifications.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  No simulated contact notifications were created because no active contacts
                  were available at trigger time.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs text-[#334155]">
                  {activeSosEvent.notifications.map((notif) => (
                    <li
                      key={notif.id}
                      className="flex flex-wrap items-center justify-between gap-2 border-b last:border-b-0 border-[#EFEBF9] pb-1 last:pb-0"
                    >
                      <span className="font-medium text-[#101A33]">
                        {notif.contact_name || 'Emergency Contact'}
                        {notif.relationship ? ` (${notif.relationship})` : ''}
                      </span>
                      <span className="font-mono text-[#5B4B9E]">
                        {notif.channel} · {notif.delivery_status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={updatingEventId === activeSosEvent.id}
                onClick={() => void handleUpdateSosStatus(activeSosEvent.id, 'resolved')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#101A33] text-white text-xs font-semibold hover:bg-[#1A294D] disabled:opacity-60 cursor-pointer"
              >
                {updatingEventId === activeSosEvent.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Mark Resolved</span>
              </button>
              <button
                type="button"
                disabled={updatingEventId === activeSosEvent.id}
                onClick={() => void handleUpdateSosStatus(activeSosEvent.id, 'cancelled')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-white text-xs font-semibold text-[#B91C1C] hover:bg-red-50 disabled:opacity-60 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cancel Demo SOS</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Emergency Contacts Section */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#101A33]">Emergency Contacts</h2>
            <p className="text-sm text-[#475569]">
              Manage up to 5 trusted contacts stored in PostgreSQL under Row-Level Security.
              Use fictional details during testing.
            </p>
          </div>
          <div className="text-xs font-mono text-[#5B4B9E] tabular-nums">
            {contacts.length} / {MAX_CONTACTS} slots · {activeContacts.length} active
          </div>
        </div>

        {loadingData ? (
          <div className="flex items-center gap-2 text-sm text-[#475569] py-4">
            <Loader2 className="w-4 h-4 animate-spin text-[#5B4B9E]" aria-hidden="true" />
            <span>Loading your emergency contacts...</span>
          </div>
        ) : contacts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DDD5F2] bg-[#F8F6FC] p-5 text-sm text-[#475569]">
            No emergency contacts saved yet. Add up to five fictional test contacts using
            the form below so simulated SOS notifications can be previewed.
          </div>
        ) : (
          <div className="divide-y divide-[#EFEBF9] border border-[#EFEBF9] rounded-xl">
            {contacts.map((contact) => {
              const isBusy =
                togglingContactId === contact.id || deletingContactId === contact.id;
              const isConfirmingDelete = confirmDeleteId === contact.id;

              return (
                <div key={contact.id} className="p-4 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-mono text-xs text-[#5B4B9E] tabular-nums">
                          Priority {contact.priority_order}
                        </span>
                        <span className="text-[#CBD5E1]" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-semibold text-[#101A33]">
                          {contact.contact_name}
                        </span>
                        <span className="text-[#CBD5E1]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[#475569]">{contact.relationship}</span>
                        <span className="text-[#CBD5E1]" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            contact.is_active ? 'text-[#5B4B9E]' : 'text-[#64748B]'
                          }`}
                        >
                          {contact.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569] font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-[#5B4B9E]" aria-hidden="true" />
                          {contact.phone_number}
                        </span>
                        {contact.email && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Mail
                                className="w-3.5 h-3.5 text-[#5B4B9E]"
                                aria-hidden="true"
                              />
                              {contact.email}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleContactActive(contact)}
                        className="px-3 py-1.5 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 cursor-pointer"
                      >
                        {togglingContactId === contact.id
                          ? 'Updating...'
                          : contact.is_active
                            ? 'Deactivate'
                            : 'Activate'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStartEditContact(contact)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setConfirmDeleteId(isConfirmingDelete ? null : contact.id)
                        }
                        aria-label={`Delete ${contact.contact_name}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#475569] hover:text-[#B91C1C] hover:border-red-200 disabled:opacity-60 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>

                  {isConfirmingDelete && (
                    <div
                      role="alertdialog"
                      aria-label={`Confirm deletion of ${contact.contact_name}`}
                      className="rounded-xl border border-red-200 bg-red-50 p-3.5 space-y-2.5 text-xs text-[#334155]"
                    >
                      <p className="font-semibold text-[#B91C1C]">
                        Delete {contact.contact_name}?
                      </p>
                      <p>
                        Deleting this emergency contact permanently removes the contact and
                        also removes its associated simulated SOS notification records under
                        Safestride&apos;s cascading database deletion rules.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={deletingContactId === contact.id}
                          onClick={() => void handleDeleteContact(contact)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B91C1C] text-white font-semibold hover:bg-[#991B1B] disabled:opacity-60 cursor-pointer"
                        >
                          {deletingContactId === contact.id && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          )}
                          <span>Confirm Delete</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingContactId === contact.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 rounded-lg border border-[#DDD5F2] bg-white text-[#101A33] font-medium hover:bg-[#F8F6FC] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Create / Edit Emergency Contact Form */}
        <form
          onSubmit={handleContactSubmit}
          noValidate
          className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#101A33]">
              {editingContactId ? 'Edit Emergency Contact' : 'Add Emergency Contact'}
            </h3>
            {editingContactId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="text-xs font-semibold text-[#5B4B9E] hover:text-[#483A84] cursor-pointer"
              >
                Cancel Editing
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="contact-name" className="block text-xs font-medium text-[#101A33]">
                Contact Full Name *
              </label>
              <input
                id="contact-name"
                type="text"
                maxLength={120}
                required
                disabled={savingContact || (!editingContactId && contacts.length >= MAX_CONTACTS)}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="e.g. Amara Okafor (Test)"
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="contact-relationship"
                className="block text-xs font-medium text-[#101A33]"
              >
                Relationship *
              </label>
              <input
                id="contact-relationship"
                type="text"
                maxLength={60}
                required
                disabled={savingContact || (!editingContactId && contacts.length >= MAX_CONTACTS)}
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                placeholder="e.g. Sister, Trusted Neighbour"
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="contact-phone" className="block text-xs font-medium text-[#101A33]">
                Phone Number (Fictional for Testing) *
              </label>
              <input
                id="contact-phone"
                type="tel"
                maxLength={30}
                required
                disabled={savingContact || (!editingContactId && contacts.length >= MAX_CONTACTS)}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+00 000 010 2401"
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="contact-email" className="block text-xs font-medium text-[#101A33]">
                Email Address (Optional)
              </label>
              <input
                id="contact-email"
                type="email"
                maxLength={255}
                disabled={savingContact || (!editingContactId && contacts.length >= MAX_CONTACTS)}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="sample.contact@example.test"
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="contact-priority"
                className="block text-xs font-medium text-[#101A33]"
              >
                Priority Position (1–5) *
              </label>
              <select
                id="contact-priority"
                disabled={savingContact || (!editingContactId && contacts.length >= MAX_CONTACTS)}
                value={priorityOrder}
                onChange={(e) => setPriorityOrder(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] focus:border-[#5B4B9E] focus:outline-none disabled:bg-slate-100"
              >
                {[1, 2, 3, 4, 5].map((slot) => {
                  const occupant = contacts.find(
                    (c) => c.priority_order === slot && c.id !== editingContactId
                  );
                  return (
                    <option key={slot} value={slot}>
                      Priority {slot}
                      {occupant ? ` (Used by ${occupant.contact_name})` : ' (Available)'}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#101A33] cursor-pointer">
                <input
                  type="checkbox"
                  disabled={savingContact || (!editingContactId && contacts.length >= MAX_CONTACTS)}
                  checked={contactActive}
                  onChange={(e) => setContactActive(e.target.checked)}
                  className="h-4 w-4 accent-[#5B4B9E]"
                />
                <span>Active for SOS notifications</span>
              </label>
            </div>
          </div>

          {!editingContactId && contacts.length >= MAX_CONTACTS && (
            <p className="text-xs font-medium text-[#B91C1C]">
              All 5 emergency contact slots are occupied. Edit or delete an existing contact
              before adding a new one.
            </p>
          )}

          {contactFormError && (
            <p role="alert" className="text-xs sm:text-sm font-medium text-[#B91C1C]">
              {contactFormError}
            </p>
          )}

          {contactFormSuccess && (
            <p role="status" className="text-xs sm:text-sm font-medium text-[#5B4B9E]">
              {contactFormSuccess}
            </p>
          )}

          <button
            type="submit"
            disabled={
              savingContact ||
              loadingData ||
              (!editingContactId && contacts.length >= MAX_CONTACTS)
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#101A33] text-white text-sm font-medium hover:bg-[#1A294D] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {savingContact ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : editingContactId ? (
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Plus className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {savingContact
                ? 'Saving Contact...'
                : editingContactId
                  ? 'Save Contact Changes'
                  : 'Add Emergency Contact'}
            </span>
          </button>
        </form>
      </section>

      {/* SOS Event History Section */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-5">
        <div>
          <h2 className="text-xl font-bold text-[#101A33]">
            Demonstration SOS Event History
          </h2>
          <p className="text-sm text-[#475569]">
            Persisted demonstration events and simulated contact notifications retrieved from
            PostgreSQL for your account.
          </p>
        </div>

        {loadingData ? (
          <div className="flex items-center gap-2 text-sm text-[#475569] py-4">
            <Loader2 className="w-4 h-4 animate-spin text-[#5B4B9E]" aria-hidden="true" />
            <span>Loading SOS event history...</span>
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DDD5F2] bg-[#F8F6FC] p-5 text-sm text-[#475569]">
            No demonstration SOS events have been recorded for your account yet.
          </div>
        ) : (
          <div className="space-y-4">
            {events.map((ev) => (
              <article
                key={ev.id}
                className="rounded-xl border border-[#EFEBF9] p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span
                        className={`font-semibold capitalize ${
                          ev.status === 'active'
                            ? 'text-[#DC2626]'
                            : ev.status === 'resolved'
                              ? 'text-[#5B4B9E]'
                              : 'text-[#475569]'
                        }`}
                      >
                        Status: {ev.status}
                      </span>
                      <span className="text-[#CBD5E1]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-medium text-[#475569]">
                        Demo Mode ({ev.coarse_area_label})
                      </span>
                    </div>
                    <div className="text-xs text-[#64748B] font-mono tabular-nums space-x-3">
                      <span>Triggered: {formatTimestamp(ev.triggered_at)}</span>
                      {ev.resolved_at && (
                        <span>
                          · {ev.status === 'cancelled' ? 'Cancelled' : 'Resolved'}:{' '}
                          {formatTimestamp(ev.resolved_at)}
                        </span>
                      )}
                    </div>
                  </div>

                  {ev.status === 'active' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={updatingEventId === ev.id}
                        onClick={() => void handleUpdateSosStatus(ev.id, 'resolved')}
                        className="px-3 py-1.5 rounded-lg bg-[#101A33] text-white text-xs font-semibold hover:bg-[#1A294D] disabled:opacity-60 cursor-pointer"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        disabled={updatingEventId === ev.id}
                        onClick={() => void handleUpdateSosStatus(ev.id, 'cancelled')}
                        className="px-3 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-[#B91C1C] hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>

                <div className="rounded-lg bg-[#F8F6FC] p-3 space-y-1.5">
                  <p className="text-xs font-semibold text-[#101A33]">
                    Simulated Notifications ({ev.notifications.length})
                  </p>
                  {ev.notifications.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No simulated notification records attached to this event (none existed
                      at trigger time or associated contacts were removed).
                    </p>
                  ) : (
                    <ul className="space-y-1 text-xs text-[#334155]">
                      {ev.notifications.map((notif) => (
                        <li
                          key={notif.id}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <span>
                            {notif.contact_name || 'Emergency Contact'}
                            {notif.relationship ? ` · ${notif.relationship}` : ''}
                          </span>
                          <span className="font-mono text-[#5B4B9E] tabular-nums">
                            {notif.channel} · {notif.delivery_status} ·{' '}
                            {formatTimestamp(notif.sent_at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
