export type PageId =
  | 'landing'
  | 'register'
  | 'login'
  | 'dashboard'
  | 'sos'
  | 'self-defence'
  | 'awareness'
  | 'health'
  | 'gbv-support'
  | 'ai-assistant'
  | 'profile';

export type FooterDialogId = 'privacy' | 'terms' | 'about' | 'contact' | null;

export type SupportedLanguage = 'en' | 'fr' | 'es' | 'sw';

export interface UserProfile {
  id: string;
  full_name: string;
  preferred_language: SupportedLanguage;
  discreet_mode_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProfileUpdateInput {
  full_name: string;
  preferred_language: SupportedLanguage;
  discreet_mode_enabled: boolean;
}

export type CoarseAreaLabel =
  | 'Demo Mode - Omitted'
  | 'Demo Mode - Campus Sample Zone'
  | 'Demo Mode - Residential Sample Zone'
  | 'Demo Mode - Transit Sample Zone';

export type SosEventStatus = 'active' | 'resolved' | 'cancelled';

export interface EmergencyContact {
  id: string;
  user_id: string;
  contact_name: string;
  relationship: string;
  phone_number: string;
  email: string | null;
  priority_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmergencyContactInput {
  contact_name: string;
  relationship: string;
  phone_number: string;
  email: string | null;
  priority_order: number;
  is_active: boolean;
}

export interface SosNotificationRecord {
  id: string;
  user_id: string;
  sos_event_id: string;
  contact_id: string;
  is_demo_mode: true;
  channel: 'demo_preview';
  delivery_status: 'simulated';
  sent_at: string;
  contact_name?: string;
  relationship?: string;
  priority_order?: number;
}

export interface SosEventRecord {
  id: string;
  user_id: string;
  is_demo_mode: true;
  coarse_area_label: CoarseAreaLabel;
  status: SosEventStatus;
  triggered_at: string;
  resolved_at: string | null;
  updated_at: string;
  notifications: SosNotificationRecord[];
}

export interface SourceReference {
  id: string;
  organization: string;
  title: string;
  url: string;
  lastVerified: string;
}

export interface EmergencyContactPlaceholder {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  email: string;
  priority: number;
  isFictionalPlaceholder: true;
}

export interface SelfDefenceModule {
  id: string;
  title: string;
  category: 'Situational Awareness' | 'Verbal Boundaries' | 'Physical Escape';
  durationMinutes: number;
  level: 'Beginner' | 'Intermediate';
  summary: string;
  steps: string[];
  safetyNote: string;
}

export interface AwarenessArticle {
  id: string;
  title: string;
  topic: 'Digital Safety' | 'Legal Rights' | 'Bystander Action' | 'Financial Autonomy';
  readMinutes: number;
  summary: string;
  keyTakeaways: string[];
  source: SourceReference;
}

export interface SyntheticPcosLog {
  id: string;
  logDate: string;
  cycleDay: number;
  painLevel: number;
  fatigueLevel: number;
  sleepHours: number;
  mood: string;
  notes: string;
  isSyntheticTestRecord: true;
}

export interface GbvSupportResource {
  id: string;
  name: string;
  category: 'National Hotline' | 'Counseling' | 'Legal Aid' | 'Medical & Shelter';
  availability: string;
  contactLine: string;
  region: string;
  description: string;
  source: SourceReference;
}
