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
