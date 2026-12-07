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

export type FirestoreResourceCollection =
  | 'awareness_articles'
  | 'self_defence_resources'
  | 'pcos_resources'
  | 'gbv_support_resources'
  | 'helplines';

export type ResourceVerificationStatus = 'verified';

export type AwarenessCategory =
  | 'personal_safety'
  | 'digital_safety'
  | 'legal_rights'
  | 'bystander_action'
  | 'financial_autonomy';

export type SelfDefenceCategory =
  | 'situational_awareness'
  | 'verbal_boundaries'
  | 'physical_escape'
  | 'safety_planning';

export type PcosCategory =
  | 'overview'
  | 'symptoms'
  | 'diagnosis'
  | 'nutrition_lifestyle'
  | 'clinical_care'
  | 'mental_wellbeing';

export type GbvSupportCategory =
  | 'crisis_support'
  | 'counseling'
  | 'legal_aid'
  | 'medical_shelter'
  | 'safety_planning';

export type HelplineCategory =
  | 'national_hotline'
  | 'sexual_assault_support'
  | 'domestic_violence'
  | 'legal_aid'
  | 'medical_emergency_referral';

export interface VerifiedResourceBase {
  id: string;
  collection: FirestoreResourceCollection;
  title: string;
  summary: string;
  content: string;
  category: string;
  source_name: string;
  source_url: string;
  language: string;
  tags: string[];
  verification_status: ResourceVerificationStatus;
  is_published: true;
  is_synthetic: false;
  created_at: string;
  updated_at: string;
  last_verified_at: string;
}

export interface VerifiedAwarenessArticle extends VerifiedResourceBase {
  collection: 'awareness_articles';
  category: AwarenessCategory;
  key_takeaways?: string[];
  read_minutes?: number;
}

export interface VerifiedSelfDefenceResource extends VerifiedResourceBase {
  collection: 'self_defence_resources';
  category: SelfDefenceCategory;
  skill_level: 'beginner' | 'intermediate' | 'all_levels';
  steps: string[];
  safety_note: string;
  duration_minutes?: number;
}

export interface VerifiedPcosResource extends VerifiedResourceBase {
  collection: 'pcos_resources';
  category: PcosCategory;
  medical_disclaimer: string;
  key_points?: string[];
}

export interface VerifiedGbvSupportResource extends VerifiedResourceBase {
  collection: 'gbv_support_resources';
  category: GbvSupportCategory;
  region: string;
  support_scope: string;
  access_url?: string;
}

export interface VerifiedHelplineResource extends VerifiedResourceBase {
  collection: 'helplines';
  category: HelplineCategory;
  country_or_region: string;
  phone_number: string;
  availability: string;
  is_toll_free?: boolean;
  text_line?: string;
  chat_url?: string;
}

export type AnyVerifiedResource =
  | VerifiedAwarenessArticle
  | VerifiedSelfDefenceResource
  | VerifiedPcosResource
  | VerifiedGbvSupportResource
  | VerifiedHelplineResource;

export interface ResourceListResponse<T extends VerifiedResourceBase = VerifiedResourceBase> {
  collection: FirestoreResourceCollection;
  items: T[];
  pagination: {
    limit: number;
    nextCursor: string | null;
    hasMore: boolean;
  };
  filters: {
    language: string | null;
    category: string | null;
  };
  excludedInvalidCount: number;
  retrievedAt: string;
}

