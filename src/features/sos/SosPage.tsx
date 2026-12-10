import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Link2,
  Loader2,
  LocateFixed,
  Mail,
  Pencil,
  Phone,
  PhoneCall,
  Plus,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  StopCircle,
  Trash2,
  XCircle,
} from 'lucide-react';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { LiveSafetyMap } from '../../components/maps/LiveSafetyMap';
import { NearbyServicesPanel } from './NearbyServicesPanel';
import { useLiveLocationTracking } from '../../hooks/useLiveLocationTracking';
import { useAuth } from '../../context/AuthContext';
import type {
  CoarseAreaLabel,
  EmergencyContact,
  LocationSharingTokenSummary,
  LocationTrackingSessionRecord,
  LocationUpdatePoint,
  NearbySafetyServiceRecord,
  SharingReadinessStatus,
  SosCapabilitiesResponse,
  SosEventRecord,
  SosEventStatus,
  SosSafetyMode,
} from '../../types/safestride';

const MAX_CONTACTS = 5;

const PERMITTED_AREA_LABELS: { value: CoarseAreaLabel; label: string }[] = [
  { value: 'Demo Mode - Omitted', label: 'Omitted (Privacy Default)' },
  { value: 'Demo Mode - Campus Sample Zone', label: 'Campus Sample Zone (Demo)' },
  {
    value: 'Demo Mode - Residential Sample Zone',
    label: 'Residential Sample Zone (Demo)',
  },
  { value: 'Demo Mode - Transit Sample Zone', label: 'Transit Sample Zone (Demo)' },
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

  // Mode selector defaults to Demonstration Mode to keep non-live testing prominent & SSR consistent
  const [safetyMode, setSafetyMode] = useState<SosSafetyMode>('demo');

  // Remote workspace state
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [events, setEvents] = useState<SosEventRecord[]>([]);
  const [capabilities, setCapabilities] = useState<SosCapabilitiesResponse | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  // SOS Trigger & lifecycle state
  const [selectedAreaLabel, setSelectedAreaLabel] =
    useState<CoarseAreaLabel>('Demo Mode - Omitted');
  const [personalConsentGranted, setPersonalConsentGranted] = useState(false);
  const [triggeringSos, setTriggeringSos] = useState(false);
  const [updatingEventId, setUpdatingEventId] = useState<string | null>(null);
  const [sosActionMessage, setSosActionMessage] = useState<string | null>(null);
  const [sosActionWarning, setSosActionWarning] = useState<string | null>(null);
  const [sosActionError, setSosActionError] = useState<string | null>(null);

  // Live location tracking & verified recipient sharing state
  const [trackingSession, setTrackingSession] =
    useState<LocationTrackingSessionRecord | null>(null);
  const [trackingTrail, setTrackingTrail] = useState<LocationUpdatePoint[]>([]);
  const [shareTokens, setShareTokens] = useState<LocationSharingTokenSummary[]>([]);
  const [sharingReadiness, setSharingReadiness] = useState<SharingReadinessStatus | null>(
    null
  );
  const [startingTracking, setStartingTracking] = useState(false);
  const [stoppingTracking, setStoppingTracking] = useState(false);
  const [issuingShareContactId, setIssuingShareContactId] = useState<string | null>(null);
  const [revokingShareId, setRevokingShareId] = useState<string | null>(null);
  const [trackingNotice, setTrackingNotice] = useState<string | null>(null);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [nearbyServices, setNearbyServices] = useState<NearbySafetyServiceRecord[]>([]);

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
  const [invitingContactId, setInvitingContactId] = useState<string | null>(null);
  const [cancellingInviteId, setCancellingInviteId] = useState<string | null>(null);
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

  const trackingSessionRef = useRef<LocationTrackingSessionRecord | null>(null);
  trackingSessionRef.current = trackingSession;

  const postLocationUpdate = useCallback(
    async (
      fix: {
        latitude: number;
        longitude: number;
        accuracyMeters: number;
        recordedAt: string;
      },
      clientEventId: string
    ) => {
      const currentSession = trackingSessionRef.current;
      if (!currentSession || !session?.access_token) return;

      try {
        const res = await fetch('/api/tracking/updates', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            tracking_session_id: currentSession.id,
            client_event_id: clientEventId,
            latitude: fix.latitude,
            longitude: fix.longitude,
            accuracy_meters: fix.accuracyMeters,
            recorded_at: fix.recordedAt,
          }),
        });

        if (res.status === 401) {
          await handleSessionExpired();
          return;
        }

        const data = (await res.json().catch(() => null)) as
          | { update?: LocationUpdatePoint; error?: string; code?: string }
          | null;

        if (!res.ok) {
          if (res.status === 409) {
            setTrackingSession(null);
            setTrackingError(data?.error || 'Live location session has ended or expired.');
          }
          return;
        }

        if (data?.update) {
          setTrackingTrail((prev) => [...prev.slice(-49), data.update!]);
        }
      } catch {
        // Transient network issues leave client watchPosition active for next update
      }
    },
    [handleSessionExpired, session?.access_token]
  );

  const {
    permissionState,
    currentFix,
    geoError,
    lowAccuracyWarning,
    requestSinglePosition,
    resetTrackingFix,
  } = useLiveLocationTracking({
    enabled: Boolean(trackingSession && trackingSession.status === 'active'),
    onFixAccepted: postLocationUpdate,
  });

  // Automatically clear watchPosition on session expiry or logout
  useEffect(() => {
    if (!session?.access_token) {
      setTrackingSession(null);
      resetTrackingFix();
    }
  }, [resetTrackingFix, session?.access_token]);

  useEffect(() => {
    if (!trackingSession) return;
    const expiryMs = new Date(trackingSession.expires_at).getTime() - Date.now();
    if (expiryMs <= 0) {
      setTrackingSession(null);
      setTrackingNotice('Your live location session reached its scheduled expiration.');
      return;
    }
    const timer = setTimeout(() => {
      setTrackingSession(null);
      setTrackingNotice('Your live location session reached its scheduled expiration.');
    }, expiryMs);
    return () => clearTimeout(timer);
  }, [trackingSession]);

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

      const [contactsRes, eventsRes, capsRes, activeTrackingRes] = await Promise.all([
        fetch('/api/contacts', { headers }),
        fetch('/api/sos/events', { headers }),
        fetch('/api/sos/capabilities', { headers }),
        fetch('/api/tracking/active', { headers }),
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
      const capsPayload = (await capsRes.json().catch(() => null)) as
        | SosCapabilitiesResponse
        | null;
      const trackingPayload = (await activeTrackingRes.json().catch(() => null)) as
        | {
            session?: LocationTrackingSessionRecord | null;
            updates?: LocationUpdatePoint[];
            shares?: LocationSharingTokenSummary[];
          }
        | null;

      if (!contactsRes.ok) {
        setPageError(
          contactsPayload?.error || 'Unable to load your emergency contacts right now.'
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
            prev || eventsPayload?.error || 'Unable to load your SOS history right now.'
        );
      } else {
        setEvents(eventsPayload?.events ?? []);
      }

      if (capsRes.ok && capsPayload) {
        setCapabilities(capsPayload);
        setSharingReadiness(capsPayload.sharing);
      }

      if (activeTrackingRes.ok && trackingPayload) {
        setTrackingSession(trackingPayload.session ?? null);
        setTrackingTrail(trackingPayload.updates ?? []);
        setShareTokens(trackingPayload.shares ?? []);
      }
    } catch {
      setPageError('Connection issue while loading your Emergency SOS workspace.');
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
          ? `Updated ${savedContact.contact_name}. No invitation was sent automatically—changes to email, phone, or active status reset prior verification and require sending a fresh verification invitation.`
          : `Added ${savedContact.contact_name} to priority position ${savedContact.priority_order}. No invitation was sent automatically—use Send Verification Invitation when you are ready.`
      );
      void fetchSosWorkspace();
    } catch {
      setContactFormError('Connection error while saving emergency contact.');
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
        `${updated.contact_name} is now ${updated.is_active ? 'active' : 'inactive'}.`
      );
    } catch {
      setContactFormError('Connection error while updating contact status.');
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
      setEvents((prev) =>
        prev.map((ev) => ({
          ...ev,
          notifications: ev.notifications.filter((n) => n.contact_id !== contact.id),
        }))
      );
      setContactFormSuccess(`Removed ${contact.contact_name}.`);
    } catch {
      setContactFormError('Connection error while removing emergency contact.');
    } finally {
      setDeletingContactId(null);
    }
  };

  const handleSendContactInvitation = async (contact: EmergencyContact) => {
    if (!session?.access_token || invitingContactId) return;
    setInvitingContactId(contact.id);
    setContactFormError(null);
    setContactFormSuccess(null);

    try {
      const res = await fetch('/api/contact-invitations/issue', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          emergency_contact_id: contact.id,
          channel: 'email',
        }),
      });

      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }

      const json = (await res.json().catch(() => null)) as
        | {
            invitation?: { maskedRecipient?: string; expiresAt?: string };
            error?: string;
          }
        | null;

      if (!res.ok || !json?.invitation) {
        setContactFormError(
          json?.error || 'Unable to send verification invitation to this contact.'
        );
        return;
      }

      setContactFormSuccess(
        `Sent verification invitation and single-use code to ${contact.contact_name} (${json.invitation.maskedRecipient || 'email'}). They can confirm or decline without creating an account.`
      );
      void fetchSosWorkspace();
    } catch {
      setContactFormError('Connection error while sending verification invitation.');
    } finally {
      setInvitingContactId(null);
    }
  };

  const handleCancelContactInvitation = async (contact: EmergencyContact) => {
    if (!session?.access_token || !contact.latest_invitation_id || cancellingInviteId) return;
    setCancellingInviteId(contact.latest_invitation_id);
    setContactFormError(null);
    setContactFormSuccess(null);

    try {
      const res = await fetch(
        `/api/contact-invitations/${contact.latest_invitation_id}/cancel`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}` },
        }
      );

      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }

      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setContactFormError(json?.error || 'Unable to cancel the pending invitation.');
        return;
      }

      setContactFormSuccess(`Cancelled pending verification invitation for ${contact.contact_name}.`);
      void fetchSosWorkspace();
    } catch {
      setContactFormError('Connection error while cancelling verification invitation.');
    } finally {
      setCancellingInviteId(null);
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
              'Demonstration SOS triggering is temporarily unavailable. Your trusted contacts and SOS history remain accessible.'
          );
          return;
        }

        setSosActionError(data?.error || 'Unable to record demonstration SOS event.');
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
          `Demonstration SOS recorded with ${createdEvent.notifications.length} simulated alert preview(s). No real emergency alert or SMS/email was sent.`
        );
      }
    } catch {
      setSosActionError('Connection error while recording demonstration SOS event.');
    } finally {
      setTriggeringSos(false);
    }
  };

  const handleStartLiveTracking = async (sosEventId?: string | null, initialFix?: typeof currentFix) => {
    if (!session?.access_token || startingTracking) return;
    if (!personalConsentGranted) {
      setTrackingError(
        'Please confirm the explicit live safety consent checkbox before enabling GPS location tracking.'
      );
      return;
    }

    setStartingTracking(true);
    setTrackingError(null);
    setTrackingNotice(null);

    try {
      const fix = initialFix ?? (await requestSinglePosition());

      const res = await fetch('/api/tracking/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          consent_granted: true,
          sos_event_id: sosEventId ?? activeSosEvent?.id ?? null,
          duration_minutes: 60,
        }),
      });

      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }

      const json = (await res.json().catch(() => null)) as
        | { session?: LocationTrackingSessionRecord; error?: string; code?: string }
        | null;

      if (!res.ok || !json?.session) {
        if (json?.code === 'ACTIVE_TRACKING_SESSION_EXISTS') {
          void fetchSosWorkspace();
        }
        setTrackingError(json?.error || 'Unable to start live location session.');
        return;
      }

      setTrackingSession(json.session);
      trackingSessionRef.current = json.session;
      setTrackingNotice(
        'Consented live tracking session started (expires automatically in 60 minutes).'
      );

      if (fix) {
        await postLocationUpdate(fix, `init_${Date.now()}`);
      }
      return json.session;
    } catch {
      setTrackingError('Connection issue while starting live location tracking.');
    } finally {
      setStartingTracking(false);
    }
  };

  const handleStopLiveTracking = async () => {
    if (!session?.access_token || !trackingSession || stoppingTracking) return;
    setStoppingTracking(true);
    setTrackingError(null);

    try {
      const res = await fetch(`/api/tracking/sessions/${trackingSession.id}/stop`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ status: 'resolved' }),
      });

      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }

      setTrackingSession(null);
      setShareTokens([]);
      resetTrackingFix();
      setTrackingNotice('Live location tracking stopped and all active share links revoked.');
    } catch {
      setTrackingError('Connection error while stopping live tracking.');
    } finally {
      setStoppingTracking(false);
    }
  };

  const handleTriggerPersonalSafetySos = async () => {
    if (!session?.access_token || triggeringSos || activeSosEvent) return;
    if (!personalConsentGranted) {
      setSosActionError(
        'Confirm explicit Personal Safety consent before activating Personal Safety SOS.'
      );
      return;
    }

    setTriggeringSos(true);
    setSosActionMessage(null);
    setSosActionWarning(null);
    setSosActionError(null);

    try {
      const fix = currentFix ?? (await requestSinglePosition());

      const response = await fetch('/api/sos/personal-safety/trigger', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          consent_granted: true,
          location_authorized: Boolean(fix),
        }),
      });

      if (response.status === 401) {
        await handleSessionExpired();
        return;
      }

      const data = (await response.json().catch(() => null)) as
        | {
            event?: SosEventRecord;
            warning?: string | null;
            error?: string;
            code?: string;
          }
        | null;

      if (!response.ok || !data?.event) {
        setSosActionError(data?.error || 'Unable to activate Personal Safety SOS.');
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
          'Personal Safety SOS activated and emergency contact notifications dispatched where configured.'
        );
      }

      // SOS automatically shares an event-bound tracking session with verified contacts.
      if (!fix) {
        setSosActionWarning([data.warning, 'GPS unavailable: live location links were not sent.'].filter(Boolean).join(' '));
        return;
      }
      let linkedSession = trackingSessionRef.current;
      if (linkedSession && linkedSession.sos_event_id !== createdEvent.id) {
        const stop = await fetch(`/api/tracking/sessions/${linkedSession.id}/stop`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ status: 'resolved' }),
        });
        if (!stop.ok) {
          setSosActionWarning([data.warning, 'SOS recorded, but the previous tracking session could not be replaced. Location links were not sent.'].filter(Boolean).join(' '));
          return;
        }
        trackingSessionRef.current = null;
        setTrackingSession(null);
        setShareTokens([]);
        setTrackingTrail([]);
        linkedSession = null;
      }
      if (!linkedSession) {
        linkedSession = (await handleStartLiveTracking(createdEvent.id, fix)) ?? null;
      }
      if (!linkedSession || linkedSession.sos_event_id !== createdEvent.id) {
        setSosActionWarning([data.warning, 'SOS recorded, but live tracking could not start. Location links were not sent.'].filter(Boolean).join(' '));
        return;
      }
      const eligible = contacts.filter(c => c.is_active && c.email?.trim() &&
        c.recipient_consent_granted === true && c.recipient_verified_at &&
        c.verified_channel === 'email');
      const linkedSessionId = linkedSession.id;
      const results = await Promise.all(eligible.map(async contact => {
        try {
          const response = await fetch('/api/sharing/issue-link', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({ tracking_session_id: linkedSessionId, emergency_contact_id: contact.id }),
          });
          return response.ok;
        } catch { return false; }
      }));
      const sent = results.filter(Boolean).length;
      setTrackingNotice(`Automatic SOS location links accepted by email provider: ${sent}/${eligible.length}.`);
      if (!eligible.length || sent !== eligible.length) {
        setSosActionWarning([data.warning, !eligible.length ? 'No active email-verified contacts are available for automatic location sharing.' : `${eligible.length - sent} automatic location link(s) failed. Check sharing readiness and contact verification.`].filter(Boolean).join(' '));
      }
      void fetchSosWorkspace();
    } catch {
      setSosActionError('Connection error while activating Personal Safety SOS.');
    } finally {
      setTriggeringSos(false);
    }
  };

  const handleUpdateSosStatus = async (
    event: SosEventRecord,
    nextStatus: Extract<SosEventStatus, 'resolved' | 'cancelled'>
  ) => {
    if (!session?.access_token || updatingEventId) return;

    setUpdatingEventId(event.id);
    setSosActionError(null);
    setSosActionMessage(null);
    setSosActionWarning(null);

    const endpoint =
      event.safety_mode === 'personal_safety' || !event.is_demo_mode
        ? `/api/sos/personal-safety/${event.id}`
        : `/api/sos/events/${event.id}`;

    try {
      const response = await fetch(endpoint, {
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

      if (updatedEvent.safety_mode === 'personal_safety' || !updatedEvent.is_demo_mode) {
        setTrackingSession(null);
        setShareTokens([]);
        resetTrackingFix();
      }

      setSosActionMessage(
        `${
          updatedEvent.is_demo_mode ? 'Demonstration' : 'Personal Safety'
        } SOS event marked as ${updatedEvent.status} at ${formatTimestamp(
          updatedEvent.resolved_at
        )}.`
      );
    } catch {
      setSosActionError('Connection error while updating SOS event status.');
    } finally {
      setUpdatingEventId(null);
    }
  };

  const handleIssueShareLink = async (contact: EmergencyContact) => {
    if (!session?.access_token || !trackingSession || issuingShareContactId) return;

    setIssuingShareContactId(contact.id);
    setTrackingError(null);
    setTrackingNotice(null);

    try {
      const res = await fetch('/api/sharing/issue-link', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          tracking_session_id: trackingSession.id,
          emergency_contact_id: contact.id,
        }),
      });

      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }

      const json = (await res.json().catch(() => null)) as
        | {
            share?: { maskedRecipient?: string; contactName?: string };
            error?: string;
          }
        | null;

      if (!res.ok) {
        setTrackingError(json?.error || 'Unable to issue verified share link.');
        return;
      }

      setTrackingNotice(
        `Sent secure temporary location link to ${
          json?.share?.contactName || contact.contact_name
        } (${json?.share?.maskedRecipient || 'verified email'}).`
      );
      void fetchSosWorkspace();
    } catch {
      setTrackingError('Connection error while issuing verified share link.');
    } finally {
      setIssuingShareContactId(null);
    }
  };

  const handleRevokeShare = async (tokenId: string) => {
    if (!session?.access_token || revokingShareId) return;
    setRevokingShareId(tokenId);
    setTrackingError(null);

    try {
      const res = await fetch(`/api/sharing/tokens/${tokenId}/revoke`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }

      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setTrackingError(json?.error || 'Unable to revoke location share.');
        return;
      }

      setTrackingNotice('Recipient location sharing link revoked immediately.');
      void fetchSosWorkspace();
    } catch {
      setTrackingError('Connection error while revoking share link.');
    } finally {
      setRevokingShareId(null);
    }
  };

  const latestMapCenter = useMemo(() => {
    if (currentFix) {
      return {
        latitude: currentFix.latitude,
        longitude: currentFix.longitude,
        accuracyMeters: currentFix.accuracyMeters,
        recordedAt: currentFix.recordedAt,
      };
    }
    const lastDbPoint = trackingTrail[trackingTrail.length - 1];
    if (lastDbPoint) {
      return {
        latitude: lastDbPoint.latitude,
        longitude: lastDbPoint.longitude,
        accuracyMeters: lastDbPoint.accuracy_meters,
        recordedAt: lastDbPoint.recorded_at,
      };
    }
    return null;
  }, [currentFix, trackingTrail]);

  const inputClass =
    'w-full min-h-[44px] rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#160F24] px-3.5 py-2.5 text-sm text-[#1E293B] dark:text-[#F5F3FF] placeholder:text-[#94A3B8] dark:placeholder:text-[#7E6BA8] focus:border-[#6D28D9] dark:focus:border-[#A78BFA] focus:outline-none disabled:opacity-60';

  return (
    <div className="space-y-6">
      {/* Mode Switcher: Demonstration Mode vs Personal Safety Mode */}
      <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6D28D9] dark:text-[#A78BFA]">
            Safety Workspace Mode
          </p>
          <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
            Choose <strong>Demonstration Mode</strong> for risk-free simulation or{' '}
            <strong>Personal Safety Mode</strong> for consented live location mapping and
            nearby emergency help.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSafetyMode('demo')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              safetyMode === 'demo'
                ? 'bg-[#6D28D9] text-white'
                : 'bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD]'
            }`}
          >
            Demonstration Mode
          </button>
          <button
            type="button"
            onClick={() => setSafetyMode('personal_safety')}
            className={`min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              safetyMode === 'personal_safety'
                ? 'bg-[#581845] text-white'
                : 'bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD]'
            }`}
          >
            <Radio className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Personal Safety Mode</span>
          </button>
        </div>
      </div>

      {/* Mode-Specific Safety Notice */}
      {safetyMode === 'demo' ? (
        <NoticeBanner variant="demo-sos" title="Demonstration Mode Only — No Real Alerts Sent">
          This Emergency SOS workspace is currently in <strong>Demonstration Mode</strong>.
          Triggering SOS Demo records simulated events for your account only—it does{' '}
          <strong>not</strong> contact emergency responders, access your device GPS location,
          or send real SMS/email messages. In a real emergency, call your local emergency
          number directly.
        </NoticeBanner>
      ) : (
        <NoticeBanner variant="demo-sos" title="Personal Safety Mode — User-Consent Required & Manual Dispatch Boundaries">
          <strong>Personal Safety Mode</strong> enables explicit-consent GPS mapping,
          nearby assistance lookup, and email notification delivery to active contacts when
          configured. SafeStride <strong>never</strong> dials 110/112 automatically and
          never dispatches emergency responders directly—always call emergency numbers
          yourself if you are in immediate danger.
        </NoticeBanner>
      )}

      {/* Direct German Emergency Call Links (Always Accessible, User-Initiated) */}
      <section className="rounded-2xl bg-white dark:bg-[#201633] border border-red-200 dark:border-red-900/60 p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#1E293B] dark:text-white flex items-center gap-2">
              <PhoneCall className="w-5 h-5 text-[#DC2626]" aria-hidden="true" />
              <span>Direct Emergency Call Links (Germany)</span>
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
              Official emergency and confidential support numbers. Tapping a link opens your
              device phone dialer—SafeStride does not place automatic calls.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <a
            href="tel:110"
            className="rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3 hover:border-[#DC2626] transition-colors"
          >
            <div>
              <p className="text-xs font-semibold text-[#DC2626] dark:text-red-300">
                Police Emergency
              </p>
              <p className="text-sm font-bold text-[#1E293B] dark:text-white">
                Polizei Notruf
              </p>
            </div>
            <span className="font-mono text-lg font-extrabold text-[#DC2626] dark:text-red-300">
              110
            </span>
          </a>

          <a
            href="tel:112"
            className="rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3 hover:border-[#DC2626] transition-colors"
          >
            <div>
              <p className="text-xs font-semibold text-[#DC2626] dark:text-red-300">
                Medical &amp; Fire
              </p>
              <p className="text-sm font-bold text-[#1E293B] dark:text-white">
                Ambulance &amp; Rescue
              </p>
            </div>
            <span className="font-mono text-lg font-extrabold text-[#DC2626] dark:text-red-300">
              112
            </span>
          </a>

          <a
            href="tel:116016"
            className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] p-4 flex items-center justify-between gap-3 hover:border-[#6D28D9] transition-colors"
          >
            <div>
              <p className="text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
                24/7 Confidential Helpline
              </p>
              <p className="text-sm font-bold text-[#1E293B] dark:text-white">
                Violence Against Women
              </p>
            </div>
            <span className="font-mono text-base font-extrabold text-[#6D28D9] dark:text-[#A78BFA]">
              116 016
            </span>
          </a>
        </div>
      </section>

      {pageError && (
        <NoticeBanner variant="demo-sos" title="Unable to Refresh Workspace">
          {pageError}
        </NoticeBanner>
      )}

      {/* SOS Action Panel (Demonstration Mode vs Personal Safety Mode) */}
      <section className="rounded-2xl bg-gradient-to-br from-[#160F24] via-[#261233] to-[#4A1238] text-white border border-[#3B2B5E] p-6 sm:p-8 flex flex-col items-center text-center space-y-6 shadow-md">
        <div className="w-full flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#F9A8D4]">
            {safetyMode === 'demo'
              ? 'Demonstration Mode · Non-Live Dispatch'
              : 'Personal Safety Mode · Explicit Consent & Live Mapping'}
          </span>
          <button
            type="button"
            disabled={loadingData}
            onClick={() => void fetchSosWorkspace()}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Workspace</span>
          </button>
        </div>

        <div className="space-y-2 max-w-xl">
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            {safetyMode === 'demo'
              ? 'Emergency SOS Trigger'
              : 'Personal Safety SOS & Check-In'}
          </h1>
          <p className="text-sm text-[#E2D9F3] leading-relaxed">
            {safetyMode === 'demo'
              ? 'Record a simulated SOS event and preview alert readiness for your active trusted contacts without sharing real GPS coordinates.'
              : 'Confirm explicit consent below to authorize your browser GPS location, activate Personal Safety SOS, and notify active emergency contacts where configured.'}
          </p>
        </div>

        {safetyMode === 'demo' ? (
          <div className="w-full max-w-md text-left space-y-1.5">
            <label
              htmlFor="sos-area-label"
              className="block text-xs font-semibold text-[#F5F3FF]"
            >
              Optional Sample Area Label (No GPS Used)
            </label>
            <select
              id="sos-area-label"
              disabled={triggeringSos || Boolean(activeSosEvent)}
              value={selectedAreaLabel}
              onChange={(e) => setSelectedAreaLabel(e.target.value as CoarseAreaLabel)}
              className="w-full min-h-[44px] rounded-xl border border-[#A78BFA]/35 bg-[#160F24]/80 px-3.5 py-2.5 text-sm text-white focus:border-[#E84C88] focus:outline-none disabled:opacity-60"
            >
              {PERMITTED_AREA_LABELS.map((item) => (
                <option key={item.value} value={item.value} className="bg-[#160F24] text-white">
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="w-full max-w-xl rounded-xl border border-white/20 bg-white/10 p-4 text-left space-y-3">
            <label className="flex items-start gap-3 text-xs sm:text-sm text-[#F5F3FF] cursor-pointer">
              <input
                type="checkbox"
                checked={personalConsentGranted}
                onChange={(e) => setPersonalConsentGranted(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#E84C88]"
              />
              <span>
                I explicitly consent to activating Personal Safety SOS and allowing my
                browser to capture live GPS location coordinates during this session.
              </span>
            </label>

            {capabilities && !capabilities.notifications.emailConfigured && (
              <div className="rounded-lg border border-amber-400/40 bg-amber-950/60 p-3 text-xs text-amber-100">
                <strong>Email Delivery Unconfigured:</strong> Transactional email delivery
                is not configured on this server right now, so automated emergency contact
                emails will report failed rather than sending real messages. Use the
                emergency call links above or contact trusted people directly.
              </div>
            )}

            {capabilities && !capabilities.notifications.contactVerificationImplemented ? (
              <div className="rounded-lg border border-white/25 bg-[#160F24]/70 p-3 text-xs text-[#E2D9F3]">
                <strong>Contact Consent &amp; Verification Policy:</strong> External SOS
                emails and live share links are sent only to active contacts with recorded
                recipient consent and verified contact channels.
              </div>
            ) : (
              <div className="rounded-lg border border-white/25 bg-[#160F24]/70 p-3 text-xs text-[#E2D9F3]">
                <strong>Verified Contact Policy:</strong> External SOS emails and live share
                links are sent only to active contacts who have accepted their SafeStride
                verification invitation via email. Unverified contacts record{' '}
                <code className="font-mono">skipped</code>—you can still activate Personal
                Safety SOS, GPS tracking, nearby help, and direct 110 / 112 / 116 016
                dialing at any time.
              </div>
            )}
          </div>
        )}

        {!loadingData && activeContacts.length === 0 && (
          <div
            role="status"
            className="w-full max-w-xl rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-left flex items-start gap-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>
              You currently have <strong>0 active trusted contacts</strong>. Triggering{' '}
              {safetyMode === 'demo' ? 'Demo SOS' : 'Personal Safety SOS'} will still
              record an event, but{' '}
              <strong>no contact alerts can be generated</strong> until you add or
              activate at least one contact below.
            </span>
          </div>
        )}

        {/* Prominent Circular SOS Trigger */}
        <div className="relative flex items-center justify-center py-2">
          {!activeSosEvent && !loadingData && (
            <span
              aria-hidden="true"
              className="sos-trigger-ring absolute w-52 h-52 rounded-full bg-[#DC2626]/20 pointer-events-none"
            />
          )}
          <button
            type="button"
            disabled={
              loadingData ||
              triggeringSos ||
              Boolean(activeSosEvent) ||
              (safetyMode === 'personal_safety' && !personalConsentGranted)
            }
            onClick={() =>
              void (safetyMode === 'demo'
                ? handleTriggerDemoSos()
                : handleTriggerPersonalSafetySos())
            }
            className="relative w-44 h-44 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.98] disabled:bg-red-400 dark:disabled:bg-red-900/60 disabled:cursor-not-allowed text-white shadow-xl flex flex-col items-center justify-center gap-2 transition-all cursor-pointer focus-visible:ring-4 focus-visible:ring-red-300"
          >
            {triggeringSos ? (
              <Loader2 className="w-10 h-10 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-10 h-10" aria-hidden="true" />
            )}
            <span className="text-lg font-bold tracking-tight">
              {triggeringSos
                ? 'ACTIVATING...'
                : safetyMode === 'demo'
                  ? 'SOS DEMO'
                  : 'PERSONAL SOS'}
            </span>
            <span className="text-xs text-red-100">
              {activeSosEvent
                ? 'Active alert in progress'
                : safetyMode === 'demo'
                  ? 'Tap to simulate'
                  : personalConsentGranted
                    ? 'Tap to activate'
                    : 'Confirm consent first'}
            </span>
          </button>
        </div>

        {sosActionError && (
          <p role="alert" className="text-sm font-medium text-red-200 max-w-xl">
            {sosActionError}
          </p>
        )}

        {sosActionWarning && (
          <div
            role="status"
            className="w-full max-w-xl rounded-xl border border-amber-400/40 bg-amber-950/60 p-3.5 text-left text-sm text-amber-100"
          >
            {sosActionWarning}
          </div>
        )}

        {sosActionMessage && (
          <p role="status" className="text-sm font-medium text-emerald-300 max-w-xl">
            {sosActionMessage}
          </p>
        )}

        {activeSosEvent && (
          <div className="w-full max-w-xl rounded-2xl border border-red-400/50 bg-[#2B1220] p-4 sm:p-5 text-left space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="inline-flex items-center gap-1.5 text-sm font-bold text-red-200">
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {activeSosEvent.is_demo_mode
                      ? 'Active Demonstration SOS Event (Simulated Only)'
                      : 'Active Personal Safety SOS Event'}
                  </span>
                </p>
                <p className="text-xs text-[#E2D9F3] mt-0.5">
                  Status Label:{' '}
                  <span className="font-medium">{activeSosEvent.coarse_area_label}</span>
                </p>
              </div>
              <span className="text-xs font-mono text-[#E2D9F3] tabular-nums">
                {formatTimestamp(activeSosEvent.triggered_at)}
              </span>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#160F24] border border-red-200 dark:border-red-900/70 p-3.5 space-y-2">
              <p className="text-xs font-semibold text-[#1E293B] dark:text-white">
                {activeSosEvent.is_demo_mode
                  ? `Simulated Contact Previews (${activeSosEvent.notifications.length}) — Demo Only`
                  : `Contact Notification Statuses (${activeSosEvent.notifications.length})`}
              </p>
              {activeSosEvent.notifications.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-[#A78BFA]">
                  No contact notifications were recorded for this event.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs text-[#334155] dark:text-[#D8CEEE]">
                  {activeSosEvent.notifications.map((notif) => (
                    <li
                      key={notif.id}
                      className="flex flex-wrap items-center justify-between gap-2 border-b last:border-b-0 border-[#EDE9FE] dark:border-[#3B2B5E] pb-1.5 last:pb-0"
                    >
                      <span className="font-medium text-[#1E293B] dark:text-white">
                        {notif.contact_name || 'Trusted Contact'}
                        {notif.relationship ? ` (${notif.relationship})` : ''}
                      </span>
                      <span className="font-mono text-[#6D28D9] dark:text-[#A78BFA]">
                        {notif.channel} · {notif.delivery_status}
                        {notif.error_code ? ` (${notif.error_code})` : ''}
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
                onClick={() => void handleUpdateSosStatus(activeSosEvent, 'resolved')}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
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
                onClick={() => void handleUpdateSosStatus(activeSosEvent, 'cancelled')}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-[#160F24] text-xs font-semibold text-[#DC2626] dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-60 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{activeSosEvent.is_demo_mode ? 'Cancel Demo SOS' : 'Cancel SOS'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Live Location Map, Tracking Controls & Verified Recipient Sharing */}
      {safetyMode === 'personal_safety' && (
        <>
          <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 sm:p-8 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#1E293B] dark:text-white">
                  Live GPS Location &amp; Map
                </h2>
                <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
                  Location updates are recorded only while an explicit tracking session is
                  active. Closing SOS or tapping Stop Sharing terminates updates immediately.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!trackingSession ? (
                  <button
                    type="button"
                    disabled={startingTracking}
                    onClick={() => void handleStartLiveTracking()}
                    className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {startingTracking ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <LocateFixed className="w-4 h-4" />
                    )}
                    <span>Start Consented Live Tracking</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={stoppingTracking}
                    onClick={() => void handleStopLiveTracking()}
                    className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {stoppingTracking ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <StopCircle className="w-4 h-4" />
                    )}
                    <span>Stop Live Sharing</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void requestSinglePosition()}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5 text-[#6D28D9]" />
                  <span>Check My GPS</span>
                </button>
              </div>
            </div>

            {geoError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3.5 text-xs text-[#DC2626] dark:text-red-300"
              >
                {geoError}
              </div>
            )}

            {lowAccuracyWarning && (
              <div
                role="status"
                className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200"
              >
                {lowAccuracyWarning}
              </div>
            )}

            {trackingError && (
              <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-red-400">
                {trackingError}
              </p>
            )}

            {trackingNotice && (
              <p role="status" className="text-xs font-medium text-[#15803D] dark:text-emerald-400">
                {trackingNotice}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3">
                <p className="text-[#64748B] dark:text-[#A78BFA]">Tracking Status</p>
                <p className="font-mono font-semibold text-[#1E293B] dark:text-white mt-0.5 capitalize">
                  {trackingSession
                    ? `Active (expires ${formatTimestamp(trackingSession.expires_at)})`
                    : `Inactive · GPS ${permissionState}`}
                </p>
              </div>
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3">
                <p className="text-[#64748B] dark:text-[#A78BFA]">Current Accuracy</p>
                <p className="font-mono font-semibold text-[#1E293B] dark:text-white mt-0.5">
                  {latestMapCenter?.accuracyMeters !== undefined
                    ? `~${Math.round(latestMapCenter.accuracyMeters)} meters`
                    : 'Not captured yet'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3">
                <p className="text-[#64748B] dark:text-[#A78BFA]">Trail Points Recorded</p>
                <p className="font-mono font-semibold text-[#1E293B] dark:text-white mt-0.5">
                  {trackingTrail.length} point(s)
                </p>
              </div>
            </div>

            <LiveSafetyMap
              center={latestMapCenter}
              trail={trackingTrail.map((pt) => ({
                latitude: pt.latitude,
                longitude: pt.longitude,
                accuracyMeters: pt.accuracy_meters,
                recordedAt: pt.recorded_at,
              }))}
              services={nearbyServices}
            />

            {/* Verified Recipient Sharing Panel */}
            <div className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-[#6D28D9] dark:text-[#A78BFA]" />
                  <h3 className="text-sm font-bold text-[#1E293B] dark:text-white">
                    Verified Trusted Contact Live Link Sharing
                  </h3>
                </div>
                <span className="text-xs font-mono font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
                  {sharingReadiness?.enabled
                    ? 'HTTPS + Secure Links Ready'
                    : 'Server Preconditions Unmet'}
                </span>
              </div>

              {sharingReadiness && !sharingReadiness.enabled ? (
                <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                  <p className="font-semibold">
                    Public recipient live share links are disabled in this environment:
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {sharingReadiness.blockingReasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <>
                  <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                    Issue a secure temporary share link with immediate access to an
                    active emergency contact who has granted recipient consent and verified
                    their email address.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeContacts.map((contact) => {
                      const contactVerified =
                        contact.recipient_consent_granted === true &&
                        Boolean(contact.recipient_verified_at) &&
                        (!contact.verified_channel || contact.verified_channel === 'email');
                      const canShare =
                        Boolean(trackingSession) &&
                        Boolean(contact.email) &&
                        contactVerified &&
                        Boolean(sharingReadiness?.enabled);
                      return (
                        <button
                          key={contact.id}
                          type="button"
                          disabled={!canShare || issuingShareContactId === contact.id}
                          onClick={() => void handleIssueShareLink(contact)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] text-xs font-semibold text-[#1E293B] dark:text-white hover:border-[#6D28D9] disabled:opacity-50 cursor-pointer"
                        >
                          {issuingShareContactId === contact.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-3.5 h-3.5 text-[#6D28D9]" />
                          )}
                          <span>
                            Share with {contact.contact_name}
                            {!contact.email
                              ? ' (Email needed)'
                              : !contactVerified
                                ? ' (Invite & consent needed)'
                                : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {shareTokens.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#DDD6FE] dark:border-[#3B2B5E]">
                  <p className="text-xs font-semibold text-[#1E293B] dark:text-white">
                    Issued Share Access ({shareTokens.length})
                  </p>
                  <ul className="space-y-1.5 text-xs">
                    {shareTokens.map((tok) => (
                      <li
                        key={tok.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] px-3 py-2"
                      >
                        <span className="font-medium text-[#1E293B] dark:text-white">
                          {tok.contact_name || 'Trusted Contact'} ·{' '}
                          <span className="font-mono text-[#6D28D9] dark:text-[#A78BFA]">
                            {tok.status}
                            {tok.verification_status ? ` (${tok.verification_status})` : ''}
                          </span>
                        </span>
                        {(tok.status === 'pending' || tok.status === 'active') && (
                          <button
                            type="button"
                            disabled={revokingShareId === tok.id}
                            onClick={() => void handleRevokeShare(tok.id)}
                            className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                          >
                            {revokingShareId === tok.id ? 'Revoking...' : 'Revoke Link'}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          <NearbyServicesPanel
            latitude={latestMapCenter?.latitude ?? null}
            longitude={latestMapCenter?.longitude ?? null}
            onServicesLoaded={setNearbyServices}
          />
        </>
      )}

      {/* Trusted Emergency Contacts Section */}
      <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#1E293B] dark:text-white">
              Trusted Emergency Contacts
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
              Manage up to 5 private contacts for your safety workspace. Adding a contact
              saves them locally to your account—send a one-time email verification
              invitation below so they can explicitly confirm consent for Personal Safety SOS
              alerts and live location links.
            </p>
          </div>
          <div className="text-xs font-mono font-semibold text-[#6D28D9] dark:text-[#A78BFA] tabular-nums">
            {contacts.length} / {MAX_CONTACTS} slots · {activeContacts.length} active
          </div>
        </div>

        {sharingReadiness && !sharingReadiness.enabled && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <p className="font-semibold">
              Verification invitation emails require configured server preconditions:
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              {sharingReadiness.blockingReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        )}

        {loadingData ? (
          <div className="flex items-center gap-2 text-sm text-[#475569] dark:text-[#C4B5FD] py-4">
            <Loader2 className="w-4 h-4 animate-spin text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
            <span>Loading your trusted contacts...</span>
          </div>
        ) : contacts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
            No trusted contacts saved yet. Add up to five contacts below so SOS alerts can
            include your support network.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {contacts.map((contact) => {
              const isBusy =
                togglingContactId === contact.id ||
                deletingContactId === contact.id ||
                invitingContactId === contact.id ||
                (Boolean(contact.latest_invitation_id) &&
                  cancellingInviteId === contact.latest_invitation_id);
              const isConfirmingDelete = confirmDeleteId === contact.id;
              const isPrimary = contact.priority_order === 1;
              const isEmailVerified =
                contact.recipient_consent_granted === true &&
                Boolean(contact.recipient_verified_at) &&
                (!contact.verified_channel || contact.verified_channel === 'email');
              const onboardingStatus = isEmailVerified
                ? 'verified'
                : contact.onboarding_status || 'not_invited';
              const canSendInvite =
                contact.is_active &&
                Boolean(contact.email) &&
                !isEmailVerified &&
                Boolean(sharingReadiness?.enabled);

              const statusLabelMap: Record<string, string> = {
                verified: `Verified (${contact.verified_channel || 'email'})`,
                pending: 'Invitation Pending',
                declined: 'Invitation Declined',
                cancelled: 'Invitation Cancelled',
                expired: 'Invitation Expired',
                superseded: 'Invitation Superseded',
                withdrawn: 'Consent Withdrawn',
                locked: 'Verification Locked',
                not_invited: 'Not Invited',
              };

              return (
                <div
                  key={contact.id}
                  className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF]/50 dark:bg-[#160F24] p-4 space-y-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA] tabular-nums">
                          {isPrimary && (
                            <Star className="w-3.5 h-3.5 text-[#E84C88]" aria-hidden="true" />
                          )}
                          {isPrimary ? 'Primary · Priority 1' : `Priority ${contact.priority_order}`}
                        </span>
                        <span className="text-[#CBD5E1] dark:text-[#4B3B6E]" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-semibold text-[#1E293B] dark:text-white">
                          {contact.contact_name}
                        </span>
                        <span className="text-[#CBD5E1] dark:text-[#4B3B6E]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[#475569] dark:text-[#C4B5FD]">
                          {contact.relationship}
                        </span>
                        <span className="text-[#CBD5E1] dark:text-[#4B3B6E]" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            contact.is_active
                              ? 'text-[#15803D] dark:text-emerald-400'
                              : 'text-[#64748B] dark:text-slate-400'
                          }`}
                        >
                          {contact.is_active ? (
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {contact.is_active ? 'Active' : 'Inactive'}
                        </span>
                        <span className="text-[#CBD5E1] dark:text-[#4B3B6E]" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            onboardingStatus === 'verified'
                              ? 'text-[#15803D] dark:text-emerald-400'
                              : onboardingStatus === 'pending'
                                ? 'text-[#6D28D9] dark:text-[#A78BFA]'
                                : onboardingStatus === 'declined' ||
                                    onboardingStatus === 'withdrawn' ||
                                    onboardingStatus === 'locked'
                                  ? 'text-[#DC2626] dark:text-red-400'
                                  : 'text-[#64748B] dark:text-[#C4B5FD]'
                          }`}
                        >
                          {onboardingStatus === 'verified' ? (
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : onboardingStatus === 'pending' ? (
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {statusLabelMap[onboardingStatus] || 'Not Invited'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569] dark:text-[#C4B5FD] font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
                          {contact.phone_number}
                        </span>
                        {contact.email && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1.5">
                              <Mail
                                className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#A78BFA]"
                                aria-hidden="true"
                              />
                              {contact.email}
                            </span>
                          </>
                        )}
                      </div>
                      {onboardingStatus === 'pending' && contact.latest_invitation_expires_at && (
                        <p className="text-xs text-[#6D28D9] dark:text-[#A78BFA]">
                          Pending email invitation expires {formatTimestamp(contact.latest_invitation_expires_at)}.
                        </p>
                      )}
                      {!isEmailVerified && !contact.email && (
                        <p className="text-xs text-[#64748B] dark:text-[#A78BFA]">
                          Add an email address to invite this contact for Personal Safety email alerts and verified live sharing.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isEmailVerified && contact.is_active && contact.email && (
                        <button
                          type="button"
                          disabled={isBusy || !canSendInvite}
                          onClick={() => void handleSendContactInvitation(contact)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {invitingContactId === contact.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {onboardingStatus === 'not_invited'
                              ? 'Send Verification Invitation'
                              : 'Resend Invitation'}
                          </span>
                        </button>
                      )}
                      {onboardingStatus === 'pending' && contact.latest_invitation_id && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCancelContactInvitation(contact)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-[#201633] text-xs font-medium text-[#DC2626] dark:text-red-300 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {cancellingInviteId === contact.latest_invitation_id
                              ? 'Cancelling...'
                              : 'Cancel Invitation'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleContactActive(contact)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF] hover:border-[#6D28D9] dark:hover:border-[#A78BFA] disabled:opacity-60 cursor-pointer"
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
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF] hover:border-[#6D28D9] dark:hover:border-[#A78BFA] disabled:opacity-60 cursor-pointer"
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
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-xs font-medium text-[#475569] dark:text-[#C4B5FD] hover:text-[#DC2626] dark:hover:text-red-300 hover:border-red-300 disabled:opacity-60 cursor-pointer"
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
                      className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3.5 space-y-2.5 text-xs text-[#334155] dark:text-red-100"
                    >
                      <p className="font-semibold text-[#DC2626] dark:text-red-300">
                        Remove {contact.contact_name}?
                      </p>
                      <p>
                        Removing this trusted contact permanently deletes their contact entry
                        and any associated notification previews or active share links.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={deletingContactId === contact.id}
                          onClick={() => void handleDeleteContact(contact)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#DC2626] text-white font-semibold hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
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
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-[#1E293B] dark:text-white font-medium cursor-pointer"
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
          className="rounded-2xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#1E293B] dark:text-white">
              {editingContactId ? 'Edit Trusted Contact' : 'Add Trusted Contact'}
            </h3>
            {editingContactId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA] hover:underline cursor-pointer"
              >
                Cancel Editing
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="space-y-1">
              <label
                htmlFor="contact-name"
                className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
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
                className={inputClass}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="contact-relationship"
                className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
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
                className={inputClass}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="contact-phone"
                className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Phone Number (Sample for Testing) *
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
                className={inputClass}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="contact-email"
                className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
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
                className={inputClass}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="contact-priority"
                className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Priority Position (1–5) *
              </label>
              <select
                id="contact-priority"
                disabled={savingContact || (!editingContactId && contacts.length >= MAX_CONTACTS)}
                value={priorityOrder}
                onChange={(e) => setPriorityOrder(Number(e.target.value))}
                className={inputClass}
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

            <div className="flex items-end pb-2.5">
              <label className="inline-flex items-center gap-2.5 text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF] cursor-pointer">
                <input
                  type="checkbox"
                  disabled={savingContact || (!editingContactId && contacts.length >= MAX_CONTACTS)}
                  checked={contactActive}
                  onChange={(e) => setContactActive(e.target.checked)}
                  className="h-4 w-4 accent-[#6D28D9]"
                />
                <span>Active for SOS notifications</span>
              </label>
            </div>
          </div>

          {!editingContactId && contacts.length >= MAX_CONTACTS && (
            <p className="text-xs font-medium text-[#DC2626] dark:text-red-400">
              All 5 trusted contact slots are occupied. Edit or remove an existing contact
              before adding another.
            </p>
          )}

          {contactFormError && (
            <p role="alert" className="text-xs sm:text-sm font-medium text-[#DC2626] dark:text-red-400">
              {contactFormError}
            </p>
          )}

          {contactFormSuccess && (
            <p role="status" className="text-xs sm:text-sm font-medium text-[#15803D] dark:text-emerald-400">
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
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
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
                  : 'Add Trusted Contact'}
            </span>
          </button>
        </form>
      </section>

      {/* SOS Event History Section */}
      <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 sm:p-8 space-y-5 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-[#1E293B] dark:text-white">
            SOS Event &amp; Notification History
          </h2>
          <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
            Saved demonstration simulations and consented Personal Safety SOS records for
            your account.
          </p>
        </div>

        {loadingData ? (
          <div className="flex items-center gap-2 text-sm text-[#475569] dark:text-[#C4B5FD] py-4">
            <Loader2 className="w-4 h-4 animate-spin text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
            <span>Loading SOS history...</span>
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
            No SOS alerts have been recorded for your account yet.
          </div>
        ) : (
          <div className="space-y-4">
            {events.map((ev) => (
              <article
                key={ev.id}
                className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF]/40 dark:bg-[#160F24] p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold capitalize ${
                          ev.status === 'active'
                            ? 'text-[#DC2626] dark:text-red-400'
                            : ev.status === 'resolved'
                              ? 'text-[#15803D] dark:text-emerald-400'
                              : 'text-[#475569] dark:text-[#C4B5FD]'
                        }`}
                      >
                        {ev.status === 'active' ? (
                          <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                        ) : ev.status === 'resolved' ? (
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <XCircle className="w-4 h-4" aria-hidden="true" />
                        )}
                        Status: {ev.status}
                      </span>
                      <span className="text-[#CBD5E1] dark:text-[#4B3B6E]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-medium text-[#475569] dark:text-[#C4B5FD]">
                        {ev.is_demo_mode ? 'Demo Mode' : 'Personal Safety Mode'} (
                        {ev.coarse_area_label})
                      </span>
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#A78BFA] font-mono tabular-nums space-x-3">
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
                        onClick={() => void handleUpdateSosStatus(ev, 'resolved')}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        disabled={updatingEventId === ev.id}
                        onClick={() => void handleUpdateSosStatus(ev, 'cancelled')}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-[#201633] text-xs font-semibold text-[#DC2626] dark:text-red-300 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-white dark:bg-[#201633] border border-[#EDE9FE] dark:border-[#3B2B5E] p-3.5 space-y-1.5">
                  <p className="text-xs font-semibold text-[#1E293B] dark:text-white">
                    {ev.is_demo_mode
                      ? `Simulated Contact Previews (${ev.notifications.length})`
                      : `Contact Notification Delivery Records (${ev.notifications.length})`}
                  </p>
                  {ev.notifications.length === 0 ? (
                    <p className="text-xs text-[#64748B] dark:text-[#A78BFA]">
                      No contact notifications recorded for this event.
                    </p>
                  ) : (
                    <ul className="space-y-1 text-xs text-[#334155] dark:text-[#D8CEEE]">
                      {ev.notifications.map((notif) => (
                        <li
                          key={notif.id}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <span>
                            {notif.contact_name || 'Trusted Contact'}
                            {notif.relationship ? ` · ${notif.relationship}` : ''}
                          </span>
                          <span className="font-mono text-[#6D28D9] dark:text-[#A78BFA] tabular-nums">
                            {notif.channel} · {notif.delivery_status}
                            {notif.error_code ? ` (${notif.error_code})` : ''} ·{' '}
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
