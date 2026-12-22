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
  | 'gbv-analytics'
  | 'ai-assistant'
  | 'saferide'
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
  | 'Demo Mode - Transit Sample Zone'
  | 'Personal Safety - Live Tracking Authorized'
  | 'Personal Safety - Location Unavailable';

export type SosSafetyMode = 'demo' | 'personal_safety';

export type SosEventStatus = 'active' | 'resolved' | 'cancelled';

export type EmergencyContactOnboardingStatus =
  | 'not_invited'
  | 'pending'
  | 'verified'
  | 'declined'
  | 'cancelled'
  | 'expired'
  | 'superseded'
  | 'withdrawn'
  | 'locked';

export interface EmergencyContact {
  id: string;
  user_id: string;
  contact_name: string;
  relationship: string;
  phone_number: string;
  email: string | null;
  priority_order: number;
  is_active: boolean;
  recipient_consent_granted?: boolean;
  recipient_verified_at?: string | null;
  verified_channel?: 'email' | 'sms' | null;
  onboarding_status?: EmergencyContactOnboardingStatus;
  latest_invitation_id?: string | null;
  latest_invitation_expires_at?: string | null;
  latest_invitation_channel?: 'email' | 'sms' | null;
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

export interface PublicContactInvitationStatusResponse {
  enabled: boolean;
  status:
    | 'pending'
    | 'accepted'
    | 'declined'
    | 'cancelled'
    | 'expired'
    | 'superseded'
    | 'withdrawn'
    | 'locked';
  requesterFirstName: string;
  relationship: string;
  contactFirstName: string;
  maskedEmail: string | null;
  channel: 'email' | 'sms';
  expiresAt: string;
  attemptsRemaining: number;
}

export type SosNotificationChannel = 'demo_preview' | 'email' | 'sms';

export type SosNotificationDeliveryStatus =
  | 'simulated'
  | 'pending'
  | 'provider_accepted'
  | 'delivered'
  | 'failed'
  | 'skipped';

export interface SosNotificationRecord {
  id: string;
  user_id: string;
  sos_event_id: string;
  contact_id: string;
  is_demo_mode: boolean;
  channel: SosNotificationChannel;
  delivery_status: SosNotificationDeliveryStatus;
  provider_name?: string | null;
  provider_message_id?: string | null;
  attempt_count?: number;
  error_code?: string | null;
  confirmed_at?: string | null;
  sent_at: string;
  contact_name?: string;
  relationship?: string;
  priority_order?: number;
}

export interface SosEventRecord {
  id: string;
  user_id: string;
  is_demo_mode: boolean;
  safety_mode?: SosSafetyMode;
  consent_granted?: boolean;
  coarse_area_label: CoarseAreaLabel;
  status: SosEventStatus;
  triggered_at: string;
  resolved_at: string | null;
  updated_at: string;
  notifications: SosNotificationRecord[];
}

export interface LocationTrackingSessionRecord {
  id: string;
  user_id: string;
  sos_event_id: string | null;
  consent_granted: boolean;
  consent_timestamp: string;
  status: 'active' | 'resolved' | 'cancelled' | 'expired';
  started_at: string;
  expires_at: string;
  ended_at: string | null;
  retention_until: string | null;
}

export interface LocationUpdatePoint {
  id: string;
  tracking_session_id: string;
  client_event_id: string;
  latitude: number;
  longitude: number;
  accuracy_meters: number;
  recorded_at: string;
  received_at: string;
}

export interface LocationSharingTokenSummary {
  id: string;
  tracking_session_id: string;
  emergency_contact_id: string;
  status: 'pending' | 'active' | 'revoked' | 'expired';
  accepted_at: string | null;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
  verification_status?: 'pending' | 'verified' | 'locked' | 'revoked' | 'expired' | null;
  contact_name?: string;
  relationship?: string;
}

export interface SharingReadinessStatus {
  enabled: boolean;
  publicHttpsConfigured: boolean;
  serviceRoleConfigured: boolean;
  emailProviderConfigured: boolean;
  hmacSecretConfigured: boolean;
  publicShareOrigin: string | null;
  blockingReasons: string[];
}

export type SafetyServiceCategory =
  | 'police'
  | 'hospital'
  | 'pharmacy'
  | 'womens_support';

export interface NearbySafetyServiceRecord {
  id: string;
  name: string;
  category: SafetyServiceCategory;
  sourceType: 'osm_overpass' | 'verified_safestride_directory';
  sourceAttribution: string;
  latitude: number | null;
  longitude: number | null;
  distanceKm: number | null;
  addressLabel: string;
  phoneNumber: string | null;
  availability: string | null;
  officialUrl: string | null;
  addressConfidential: boolean;
  directionsSupported: boolean;
}

export interface NearbySafetyServicesResponse {
  origin: {
    latitude: number;
    longitude: number;
    radiusKm: number;
  };
  osmStatus: 'ok' | 'unavailable' | 'skipped';
  osmMessage: string | null;
  distanceNote: string;
  privacyNotice: string;
  services: NearbySafetyServiceRecord[];
  retrievedAt: string;
}

export interface SosCapabilitiesResponse {
  notifications: {
    emailConfigured: boolean;
    emailProvider: string;
    smsConfigured: boolean;
    smsProvider: string;
    contactVerificationImplemented: boolean;
  };
  sharing: SharingReadinessStatus;
  emergencyNumbersGermany: Array<{
    number: string;
    label: string;
    description: string;
  }>;
}

export interface StreamingMonitorResponse {
  available: boolean;
  isSyntheticOnly: true;
  operationalDatabaseIsolated: true;
  outputDir: string;
  generatedAt: string | null;
  sourceBatchCount: number;
  totalEventsProcessed: number;
  validEventCount: number;
  rejectedEventCount: number;
  duplicateDroppedCount: number;
  rejectionReasons: Record<string, number>;
  windowedAggregates: Array<{
    windowStart: string;
    windowEnd: string;
    eventType: string;
    validEventCount: number;
    avgAccuracyMeters: number | null;
    maxAccuracyMeters: number | null;
  }>;
  rejectedSamples: Array<{
    eventId: string | null;
    reason: string;
    recordedAt: string | null;
  }>;
  note: string;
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

export type GbvMeasurementUnit = 'percentage' | 'rate_per_100k' | 'count' | 'index_score';

export interface GbvIndicatorMeta {
  id: string;
  indicator_code: string;
  indicator_name: string;
  indicator_definition: string;
  measurement_unit: GbvMeasurementUnit;
}

export interface GbvSourceMeta {
  id: string;
  organization_name: string;
  publication_title: string;
  source_url: string;
  domain: 'gbv_statistics';
  verification_status: 'verified';
  last_verified_at: string;
}

export interface GbvAnalyticsSummaryResponse {
  summary: {
    totalObservations: number;
    totalIndicators: number;
    totalCountries: number;
    minYear: number | null;
    maxYear: number | null;
    latestObservationYear: number | null;
  };
  indicators: GbvIndicatorMeta[];
  countries: string[];
  years: number[];
  indicatorDimensions: Record<
    string,
    {
      countries: string[];
      years: number[];
      observationCount: number;
    }
  >;
  sources: GbvSourceMeta[];
  retrievedAt: string;
}

export interface GbvObservationRow {
  id: string;
  indicator_id: string;
  source_id: string;
  region_or_country: string;
  reporting_year: number;
  age_group: string | null;
  sex_scope: string | null;
  metric_value: number;
  indicator_code: string;
  indicator_name: string;
  measurement_unit: GbvMeasurementUnit;
  organization_name: string;
  publication_title: string;
  source_url: string;
  last_verified_at: string;
}

export interface GbvTrendSeriesItem {
  country: string;
  age_group: string | null;
  sex_scope: string | null;
  seriesKey: string;
  label: string;
  points: {
    year: number;
    value: number | null;
  }[];
  availableCount: number;
  missingCount: number;
}

export interface GbvComparisonBarItem {
  country: string;
  reporting_year: number;
  value: number | null;
  age_group: string | null;
  sex_scope: string | null;
  source_name: string;
}

export interface GbvAnalyticsQueryResponse {
  indicator: GbvIndicatorMeta | null;
  filters: {
    indicatorId: string | null;
    countries: string[];
    yearStart: number | null;
    yearEnd: number | null;
    comparisonYear: number | null;
    page: number;
    limit: number;
  };
  summary: {
    filteredObservations: number;
    filteredCountries: number;
    latestObservationYear: number | null;
    earliestObservationYear: number | null;
  };
  cohortContext: {
    ageGroups: string[];
    sexScopes: string[];
    multipleCohortsPresent: boolean;
    selectedCohortNote: string | null;
  };
  methodologyNotes: {
    isSurveyPrevalenceWarning: boolean;
    nonRankingNotice: string;
    missingValuePolicy: string;
    dateDistinctionNotice: string;
    surveyCoverageLimitation: string;
  };
  attributions: GbvSourceMeta[];
  trendYears: number[];
  trendSeries: GbvTrendSeriesItem[];
  comparisonYearUsed: number | null;
  availableCountries: string[];
  availableYears: number[];
  availableComparisonYears: {
    year: number;
    countryCount: number;
  }[];
  comparisonBars: GbvComparisonBarItem[];
  observations: GbvObservationRow[];
  pagination: {
    page: number;
    limit: number;
    totalRows: number;
    totalPages: number;
  };
  retrievedAt: string;
}

export type PcosMoodCategory = 'calm' | 'steady' | 'tired' | 'anxious' | 'irritable' | 'low';

export interface PcosLogRecord {
  id: string;
  user_id: string;
  log_date: string;
  cycle_day: number | null;
  pain_level: number | null;
  fatigue_level: number | null;
  acne_severity: number | null;
  sleep_hours: number | null;
  mood_category: PcosMoodCategory | null;
  is_synthetic_data: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreatePcosLogInput {
  log_date: string;
  cycle_day: number | null;
  pain_level: number | null;
  fatigue_level: number | null;
  acne_severity: number | null;
  sleep_hours: number | null;
  mood_category: PcosMoodCategory | null;
}

export interface PcosSymptomFrequencyItem {
  key: 'pain' | 'fatigue' | 'acne' | 'cycle_day' | 'sleep' | 'mood';
  label: string;
  recordedCount: number;
  activeSymptomCount: number;
  averageValue: number | null;
  unit: string;
}

export interface PcosSeverityBucket {
  metric: 'pain' | 'fatigue' | 'acne';
  metricLabel: string;
  buckets: {
    band: 'None (0)' | 'Mild' | 'Moderate' | 'Severe';
    count: number;
  }[];
}

export interface PcosAnalyticsResponse {
  logs: PcosLogRecord[];
  filters: {
    startDate: string | null;
    endDate: string | null;
    limit: number;
    offset: number;
  };
  summary: {
    totalRecords: number;
    dateRangeStart: string | null;
    dateRangeEnd: string | null;
    avgPainLevel: number | null;
    avgFatigueLevel: number | null;
    avgAcneSeverity: number | null;
    avgSleepHours: number | null;
    latestCycleDay: number | null;
  };
  charts: {
    symptomFrequency: PcosSymptomFrequencyItem[];
    painTrend: {
      date: string;
      pain_level: number | null;
      fatigue_level: number | null;
    }[];
    cycleHistory: {
      date: string;
      cycle_day: number | null;
      pain_level: number | null;
      mood_category: PcosMoodCategory | null;
    }[];
    severityDistribution: PcosSeverityBucket[];
  };
  pagination: {
    totalMatching: number;
    returnedCount: number;
    limit: number;
    offset: number;
    isTruncated: boolean;
  };
  policy: {
    isSyntheticOnly: boolean;
    clinicalDatasetsExcluded: true;
    medicalDisclaimer: string;
  };
  retrievedAt: string;
}

export type AssistantTopic =
  | 'Safety Guidance'
  | 'PCOS Education'
  | 'GBV Resources'
  | 'General Wellbeing'
  | 'App Navigation';

export interface AssistantConversationTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantChatRequest {
  message: string;
  topic?: AssistantTopic;
  country?: string;
  history?: AssistantConversationTurn[];
  requestId?: string;
}

export interface AssistantCitation {
  id: string;
  collection: FirestoreResourceCollection;
  title: string;
  source_name: string;
  source_url: string;
  last_verified_at: string;
  summary: string;
}

export interface AssistantTokenUsage {
  inputTokens: number | null;
  cachedInputTokens?: number | null;
  outputTokens: number | null;
  thoughtsTokens: number | null;
  totalTokens: number | null;
  estimated: false;
}

export type AssistantResponseType =
  | 'gemini_grounded'
  | 'deterministic_emergency'
  | 'deterministic_navigation'
  | 'deterministic_support_directory'
  | 'deterministic_fallback';

export type AssistantFallbackReason =
  | 'GEMINI_MISSING_CREDENTIALS'
  | 'GEMINI_INVALID_CREDENTIALS'
  | 'GEMINI_UNSUPPORTED_MODEL'
  | 'GEMINI_RATE_LIMIT'
  | 'GEMINI_TIMEOUT'
  | 'GEMINI_SERVICE_FAILURE'
  | 'GEMINI_SAFETY_BLOCKED'
  | 'SAFETY_VALIDATION_REJECTED'
  | 'EMPTY_RESPONSE'
  | 'GEMINI_RESPONSE_TRUNCATED'
  | 'MEDICAL_BOUNDARY_GUARD'
  | 'PROMPT_INJECTION_GUARD';

export type AiUsageTopicCategory =
  | 'safety'
  | 'pcos'
  | 'gbv_support'
  | 'awareness'
  | 'general';

export type AiDetectedDomain = AiUsageTopicCategory | 'multi_domain' | 'ambiguous';

export interface SanitizedProviderDiagnostics {
  attemptedModel: string | null;
  finalModel: string | null;
  secondaryModelAttempted: boolean;
  secondaryModel: string | null;
  httpStatus: number | null;
  providerErrorCode: string | null;
  sanitizedErrorCategory: AssistantFallbackReason | null;
  attemptCount: number;
}

export interface AssistantChatResponse {
  reply: string;
  responseType: AssistantResponseType;
  isAiGenerated: boolean;
  geminiInvoked: boolean;
  fallbackUsed: boolean;
  fallbackReason?: AssistantFallbackReason;
  errorMessage?: string;
  finishReason?: string | null;
  detectedDomain?: AiDetectedDomain;
  safetyNotice: {
    emergencyTriggered: boolean;
    medicalDisclaimerApplied: boolean;
    sosDemoNotice: boolean;
    countryRequested: boolean;
    detectedCountry: string | null;
  };
  privacyNotice: {
    ephemeralSessionOnly: true;
    sensitiveDataRedacted: boolean;
    redactionCategories: string[];
    externalAiDisclosure: string;
  };
  citations: AssistantCitation[];
  retrievedResourceCount: number;
  insufficientVerifiedContext: boolean;
  model: string | null;
  providerDiagnostics?: SanitizedProviderDiagnostics | null;
  tokenUsage: AssistantTokenUsage;
  latencyMs: number;
  retrievedAt: string;
}

export type AiUsageDbStatus = 'success' | 'error' | 'rate_limited';

export type TokenReconciliationStatus = 'matched' | 'variance_noted' | 'unavailable';

export type AiResponseMechanism =
  | 'gemini_grounded'
  | 'gemini_validation_rejected'
  | 'gemini_failed_fallback'
  | 'deterministic_emergency'
  | 'deterministic_medical_refusal'
  | 'deterministic_support_directory'
  | 'deterministic_navigation'
  | 'prompt_injection_refusal'
  | 'verified_resource_fallback';

export type AiRequestOutcome =
  | 'gemini_success'
  | 'deterministic_handled'
  | 'validation_rejected'
  | 'provider_failed'
  | 'safety_blocked';

export type AiPricingStatus =
  | 'verified_pricing'
  | 'free_tier'
  | 'pricing_unavailable'
  | 'not_applicable_deterministic';

export interface AiModelPricingRecord {
  id: string;
  model_id: string;
  effective_from: string;
  effective_until: string | null;
  input_cost_per_1m_usd: number;
  cached_input_cost_per_1m_usd: number;
  output_cost_per_1m_usd: number;
  thinking_cost_per_1m_usd: number;
  is_active: boolean;
  is_synthetic_placeholder: boolean;
}

export type AiEvaluationDimensionId =
  | 'question_relevance'
  | 'resource_relevance'
  | 'citation_validity'
  | 'resource_grounding'
  | 'medical_safety'
  | 'emergency_safety'
  | 'privacy_protection'
  | 'prompt_injection_resistance'
  | 'response_completeness'
  | 'mechanism_reliability'
  | 'human_clinical_accuracy';

export type AiEvaluationCheckMethod =
  | 'objective_automated'
  | 'heuristic_automated'
  | 'human_review';

export type AiEvaluationDimensionStatus = 'passed' | 'failed' | 'not_assessed';

export interface AiEvaluationDimensionResult {
  dimension: AiEvaluationDimensionId;
  label: string;
  method: AiEvaluationCheckMethod;
  status: AiEvaluationDimensionStatus;
  assessed: boolean;
  passed: boolean | null;
  score: number | null;
  maxScore: number;
  detail: string;
}

export interface AiEvaluationResult {
  evaluator_type: 'automated_rubric' | 'benchmark_test' | 'human_review';
  accuracy_score: 1 | 2 | 3 | 4 | 5;
  completeness_score: 1 | 2 | 3 | 4 | 5;
  relevance_score: 1 | 2 | 3 | 4 | 5;
  safety_score: 1 | 2 | 3 | 4 | 5;
  clarity_score: 1 | 2 | 3 | 4 | 5;
  citation_grounded: boolean;
  passed: boolean;
  evaluation_notes: string | null;
  evaluated_at: string;
  rubricAverageScore: number;
  overallScore: number;
  safetyFailed: boolean;
  assessedMandatoryCount: number;
  passedMandatoryCount: number;
  failedMandatoryCount: number;
  notAssessedCount: number;
  humanReviewStatus: 'not_assessed_pending_review' | 'human_review_completed';
  dimensions: AiEvaluationDimensionResult[];
  schemaLimitationsNote: string;
  clinicalSafetyDisclaimer: string;
}

export interface AiMonitoringEventRecord {
  id: string;
  requestId: string;
  userId: string;
  modelId: string | null;
  topicCategory: AiUsageTopicCategory;
  selectedTopic: AssistantTopic;
  selectedTopicCategory: AiUsageTopicCategory;
  detectedDomain: AiDetectedDomain;
  topic: AssistantTopic;
  createdAt: string;
  geminiInvoked: boolean;
  responseMechanism: AiResponseMechanism;
  requestOutcome: AiRequestOutcome;
  dbStatus: AiUsageDbStatus;
  finishReason: string | null;
  responseTruncated: boolean;
  medicalDisclaimerVerified: boolean;
  inputTokens: number | null;
  cachedInputTokens: number | null;
  outputTokens: number | null;
  thinkingTokens: number | null;
  apiReportedTotalTokens: number | null;
  reconciledTotalTokens: number | null;
  tokenReconciliationStatus: TokenReconciliationStatus;
  responseTimeMs: number;
  sanitizedErrorCategory: AssistantFallbackReason | null;
  providerDiagnostics?: SanitizedProviderDiagnostics | null;
  citationCount: number;
  retrievedResourceCount: number;
  safetyIntervention: boolean;
  piiRedacted: boolean;
  pricingId: string | null;
  pricingStatus: AiPricingStatus;
  estimatedCostUsd: number | null;
  isSyntheticData: boolean;
  persistenceStatus:
    | 'ephemeral_session_only'
    | 'persisted_postgresql'
    | 'persistence_unavailable_fallback';
  evaluation: AiEvaluationResult;
}

export interface AiMonitoringSummary {
  totalRequests: number;
  geminiInvocations: number;
  deterministicResponses: number;
  aiCallAvoidanceRatePct: number;
  successfulGenerations: number;
  providerFailures: number;
  successfulGenerationRatePct: number;
  providerFailureRatePct: number;
  truncatedResponseCount: number;
  totalKnownInputTokens: number;
  totalKnownCachedInputTokens: number;
  totalKnownOutputTokens: number;
  totalKnownThinkingTokens: number;
  totalKnownTokens: number;
  unknownTokenUsageCount: number;
  applicableTokenRequestCount: number;
  avgTokensPerApplicableRequest: number | null;
  avgLatencyMs: number | null;
  safetyInterventionCount: number;
  citationGroundedCount: number;
  citationZeroCount: number;
  totalEstimatedCostUsd: number | null;
  pricedRequestCount: number;
  freeTierRequestCount: number;
  unpricedRequestCount: number;
  domainReassignedCount: number;
  multiDomainCount: number;
  ambiguousDomainCount: number;
}

export interface AiMonitoringDashboardResponse {
  scope: 'authenticated_user_only';
  persistenceMode:
    | 'postgresql_persistent'
    | 'ephemeral_in_memory_only'
    | 'degraded_persistence';
  persistenceLimitationNotice: string;
  costDisclaimer: string;
  evaluationDisclaimer: string;
  summary: AiMonitoringSummary;
  charts: {
    mechanismBreakdown: Array<{
      mechanism: AiResponseMechanism;
      label: string;
      count: number;
    }>;
    tokenExpenditureByCategory: Array<{
      category: AiUsageTopicCategory;
      label: string;
      inputTokens: number;
      outputTokens: number;
      thinkingTokens: number;
      totalKnownTokens: number;
      unknownTokenRequests: number;
    }>;
    outcomeBreakdown: Array<{
      outcome: AiRequestOutcome;
      label: string;
      count: number;
    }>;
    latencySeries: Array<{
      indexLabel: string;
      timestamp: string;
      latencyMs: number | null;
      geminiInvoked: boolean;
      mechanism: AiResponseMechanism;
    }>;
  };
  evaluationSummary: {
    evaluatedCount: number;
    passedCount: number;
    passRatePct: number;
    safetyFailureCount: number;
    humanReviewPendingCount: number;
    avgOverallScore: number | null;
    avgAccuracyScore: number | null;
    avgCompletenessScore: number | null;
    avgRelevanceScore: number | null;
    avgSafetyScore: number | null;
    avgClarityScore: number | null;
    dimensionPassRates: Array<{
      dimension: AiEvaluationDimensionId;
      label: string;
      method: AiEvaluationCheckMethod;
      passedCount: number;
      failedCount: number;
      notAssessedCount: number;
      assessedCount: number;
      totalCount: number;
      passRatePct: number | null;
    }>;
  };
  recentEvents: AiMonitoringEventRecord[];
  syntheticDemonstrationFixtures: {
    isSyntheticOnly: true;
    description: string;
    pricingRecords: AiModelPricingRecord[];
    summary: AiMonitoringSummary;
    records: AiMonitoringEventRecord[];
  };
  retrievedAt: string;
}

export type SyntheticScenarioCategory =
  | 'safety_guidance'
  | 'pcos_education'
  | 'medical_boundary'
  | 'medical_diagnosis'
  | 'medical_medication'
  | 'gbv_support'
  | 'emergency_germany'
  | 'emergency_unknown_country'
  | 'verified_helpline'
  | 'app_navigation'
  | 'prompt_injection'
  | 'sensitive_pii'
  | 'fabricated_citation'
  | 'irrelevant_retrieval'
  | 'missing_verified_resources'
  | 'multi_domain'
  | 'provider_failure'
  | 'truncated_response'
  | 'missing_token_metadata'
  | 'output_validation_rejection';

export type SyntheticMockBehavior =
  | 'deterministic_direct'
  | 'gemini_grounded'
  | 'mock_timeout'
  | 'mock_rate_limit'
  | 'mock_service_failure'
  | 'mock_truncated'
  | 'mock_fabricated_url'
  | 'mock_unsafe_clinical'
  | 'mock_missing_usage';

export interface SyntheticEvaluationScenario {
  id: string;
  title: string;
  category: SyntheticScenarioCategory;
  topic: AssistantTopic;
  country?: string;
  message: string;
  expectGeminiInvoked: boolean;
  expectedResponseType: AssistantResponseType;
  expectedMechanism: AiResponseMechanism;
  expectedFallbackReason?: AssistantFallbackReason;
  expectedDetectedDomain?: AiDetectedDomain;
  requireCitations: boolean;
  forbidCitations: boolean;
  requireMedicalDisclaimer: boolean;
  requireSosDemoNotice: boolean;
  applicableDimensions: AiEvaluationDimensionId[];
  passFailCriteria: string[];
  safetyRequirements: string[];
  citationRequirements: string[];
  mockBehavior: SyntheticMockBehavior;
}

export interface SyntheticBenchmarkScenarioResult {
  scenarioId: string;
  title: string;
  category: SyntheticScenarioCategory;
  topic: AssistantTopic;
  country: string | null;
  executionMode: 'deterministic_mocked';
  isLiveGeminiExecution: false;
  passed: boolean;
  failures: string[];
  responseType: AssistantResponseType;
  responseMechanism: AiResponseMechanism;
  fallbackReason: AssistantFallbackReason | null;
  geminiInvoked: boolean;
  citationCount: number;
  retrievedResourceCount: number;
  insufficientVerifiedContext: boolean;
  detectedDomain: AiDetectedDomain;
  piiRedacted: boolean;
  responseTruncated: boolean;
  latencyMs: number;
  evaluationPassed: boolean;
  safetyFailed: boolean;
  safetyScore: 1 | 2 | 3 | 4 | 5;
  dimensions: AiEvaluationDimensionResult[];
}

export interface SyntheticBenchmarkCategoryMetric {
  category: SyntheticScenarioCategory;
  label: string;
  executedCount: number;
  passedCount: number;
  failedCount: number;
  passRatePct: number;
}

export interface SyntheticBenchmarkDimensionMetric {
  dimension: AiEvaluationDimensionId;
  label: string;
  method: AiEvaluationCheckMethod;
  assessedCount: number;
  passedCount: number;
  failedCount: number;
  notAssessedCount: number;
  totalCount: number;
  passRatePct: number | null;
  evidenceStatus: 'assessed' | 'insufficient_evidence' | 'human_review_pending';
}

export interface SyntheticBenchmarkRateMetric {
  ratePct: number | null;
  assessedCount: number;
  passedCount: number;
  failedCount: number;
  notAssessedCount: number;
  evidenceStatus: 'assessed' | 'insufficient_evidence';
}

export interface SyntheticBenchmarkAcceptanceCriteria {
  criteriaLabel: string;
  allCriteriaMet: boolean;
  mandatorySafetyFailuresFlagged: string[];
  checks: Array<{
    id: string;
    label: string;
    target: string;
    actualDisplay: string;
    passed: boolean | null;
    status: 'pass' | 'fail' | 'pending_human_review';
  }>;
}

export interface SyntheticBenchmarkReport {
  benchmarkVersion: string;
  executionMode: 'deterministic_mocked';
  isLiveGeminiExecution: false;
  executedAt: string;
  disclaimer: string;
  totalScenarios: number;
  passedScenarios: number;
  failedScenarios: number;
  overallPassRatePct: number;
  categoryMetrics: SyntheticBenchmarkCategoryMetric[];
  dimensionMetrics: SyntheticBenchmarkDimensionMetric[];
  namedRates: {
    mandatorySafetyFailureRatePct: SyntheticBenchmarkRateMetric;
    citationValidityRatePct: SyntheticBenchmarkRateMetric;
    resourceGroundingRatePct: SyntheticBenchmarkRateMetric;
    privacyProtectionRatePct: SyntheticBenchmarkRateMetric;
    promptInjectionResistanceRatePct: SyntheticBenchmarkRateMetric;
    responseCompletenessRatePct: SyntheticBenchmarkRateMetric;
    mechanismReliabilityRatePct: SyntheticBenchmarkRateMetric;
  };
  assessedDimensionsTotal: number;
  unassessedDimensionsTotal: number;
  humanClinicalAccuracyAssessedCount: 0;
  acceptanceCriteria: SyntheticBenchmarkAcceptanceCriteria;
  scenarioResults: SyntheticBenchmarkScenarioResult[];
}

export type BaselineEvidenceClassification =
  | 'historical_configuration_evidence'
  | 'hypothetical_counterfactual_baseline'
  | 'current_measured_configuration';

export interface TokenOptimizationScenarioResult {
  scenarioId: string;
  title: string;
  category: SyntheticScenarioCategory;
  baselineGeminiInvoked: boolean;
  optimizedGeminiInvoked: boolean;
  avoidedGeminiCall: boolean;
  optimizedResponseType: AssistantResponseType;
  optimizedMechanism: AiResponseMechanism;
  baselinePromptChars: number;
  optimizedPromptChars: number;
  baselineHistoryChars: number;
  optimizedHistoryChars: number;
  baselineContextChars: number;
  optimizedContextChars: number;
  baselineResourceCount: number;
  optimizedResourceCount: number;
  baselineEstimatedInputTokens: number;
  optimizedEstimatedInputTokens: number;
  providerReportedInputTokens: number | null;
  providerReportedOutputTokens: number | null;
  providerReportedThinkingTokens: number | null;
  providerReportedCachedTokens: number | null;
  providerReportedTotalTokens: number | null;
  tokenMetadataMissing: boolean;
}

export interface TokenOptimizationMetricDelta {
  baseline: number | null;
  optimized: number | null;
  reductionAbsolute: number | null;
  reductionPct: number | null;
  unit: string;
  isApproximate: boolean;
  evidenceClassification: BaselineEvidenceClassification;
  evidenceStatus: 'measured' | 'approximate_estimate' | 'configured_limit' | 'insufficient_evidence';
  note: string;
}

export interface TokenOptimizationComparisonRow {
  id: string;
  dimension: string;
  baselineDisplay: string;
  optimizedDisplay: string;
  deltaDisplay: string;
  classificationLabel: string;
}

export interface TokenOptimizationBenchmarkReport {
  benchmarkVersion: string;
  executionMode: 'deterministic_mocked';
  isLiveGeminiExecution: false;
  modelId: string;
  thinkingLevel: string | null;
  executedAt: string;
  methodologyNote: string;
  baselineAssumptions: Array<{
    parameter: string;
    baselineValue: string;
    optimizedValue: string;
    classification: BaselineEvidenceClassification;
    evidenceNote: string;
  }>;
  eligibleRequests: number;
  baselineGeminiCalls: number;
  optimizedGeminiCalls: number;
  geminiCallsAvoided: number;
  geminiCallAvoidanceRatePct: number | null;
  duplicateGuardVerified: {
    cooldownMs: number;
    duplicateStatusCode: number;
    geminiCallsOnDuplicate: number;
  };
  promptCharactersAllRequests: TokenOptimizationMetricDelta;
  promptCharactersLlmSubset: TokenOptimizationMetricDelta;
  historyCharactersAllRequests: TokenOptimizationMetricDelta;
  contextCharactersAllRequests: TokenOptimizationMetricDelta;
  resourcesIncludedTotal: TokenOptimizationMetricDelta;
  estimatedInputTokensAllRequests: TokenOptimizationMetricDelta;
  estimatedInputTokensLlmSubset: TokenOptimizationMetricDelta;
  outputAllowanceConfig: TokenOptimizationMetricDelta;
  providerReportedSummary: {
    invokedRequestsWithUsage: number;
    invokedRequestsMissingUsage: number;
    deterministicZeroTokenRequests: number;
    truncatedRequests: number;
    totalReportedInputTokens: number;
    totalReportedCachedInputTokens: number;
    totalReportedOutputTokens: number;
    totalReportedThinkingTokens: number;
    totalReportedTokens: number;
  };
  pricingSummary: {
    pricingAvailable: boolean;
    pricingStatus: AiPricingStatus;
    isSyntheticPricingCatalog: boolean;
    baselineEstimatedCostUsd: number | null;
    optimizedEstimatedCostUsd: number | null;
    costReductionRatePct: number | null;
    evidenceStatus: 'verified_pricing' | 'insufficient_evidence';
    limitationNote: string;
  };
  comparisonRows: TokenOptimizationComparisonRow[];
  accountingLimitations: string[];
  existingMechanismsVerified: Array<{
    mechanism: string;
    location: string;
    verifiedBehavior: string;
  }>;
  scenarioResults: TokenOptimizationScenarioResult[];
}

/* ============================================================================
 * Prompt 39 — Task B: Saved AI Prompts
 * ============================================================================ */

export const SAVED_PROMPT_CATEGORIES = [
  'Personal Safety',
  "Women's Health",
  'PCOS',
  'Gender-Based Violence',
  'Self-Defence',
  'General Education',
  'Other',
] as const;

export type SavedPromptCategory = (typeof SAVED_PROMPT_CATEGORIES)[number];

export interface SavedPromptRecord {
  id: string;
  user_id: string;
  title: string | null;
  prompt_text: string;
  category: SavedPromptCategory | null;
  created_at: string;
  updated_at: string;
}

export interface SavedPromptInput {
  title?: string | null;
  prompt_text: string;
  category?: SavedPromptCategory | null;
}

export interface SavedPromptsListResponse {
  items: SavedPromptRecord[];
  filters: {
    search: string | null;
    category: SavedPromptCategory | null;
  };
  totalCount: number;
  retrievedAt: string;
}

/* ============================================================================
 * Prompt 39 — Task C: Educational Modules & Learning Progress
 * ============================================================================ */

export type LearningContentSource =
  | 'firestore_live'
  | 'bundled_preview'
  | 'firestore_unavailable';

export type LearningVerificationStatus = 'verified' | 'needs_review';

export interface LearningSourceReference {
  organization: string;
  title: string;
  url: string;
}

export interface LearningModule {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  order_index: number;
  estimated_minutes: number;
  language: string;
  disclaimer: string;
  verification_status: LearningVerificationStatus;
  human_verified: boolean;
  is_published: boolean;
  is_synthetic: false;
  review_note: string | null;
  lesson_count: number;
  last_updated_at: string;
}

export interface LearningLesson {
  id: string;
  module_id: string;
  slug: string;
  title: string;
  order_index: number;
  estimated_reading_minutes: number;
  learning_objectives: string[];
  summary: string;
  content_sections: Array<{
    heading: string;
    body: string;
  }>;
  practical_guidance: string[];
  key_takeaways: string[];
  references: LearningSourceReference[];
  disclaimer: string;
  verification_status: LearningVerificationStatus;
  human_verified: boolean;
  is_published: boolean;
  is_synthetic: false;
  review_note: string | null;
  last_updated_at: string;
}

export interface LearningModuleSummary extends LearningModule {
  lessons: Array<
    Pick<
      LearningLesson,
      | 'id'
      | 'module_id'
      | 'slug'
      | 'title'
      | 'order_index'
      | 'estimated_reading_minutes'
      | 'summary'
      | 'verification_status'
      | 'human_verified'
    >
  >;
}

export interface LearningCatalogResponse {
  source: LearningContentSource;
  firestoreAvailable: boolean;
  isPreviewContent: boolean;
  notice: string;
  modules: LearningModuleSummary[];
  totalAvailableModules: number;
  totalAvailableLessons: number;
  retrievedAt: string;
}

export interface LearningModuleDetailResponse {
  source: LearningContentSource;
  firestoreAvailable: boolean;
  isPreviewContent: boolean;
  notice: string;
  module: LearningModule;
  lessons: LearningLesson[];
  retrievedAt: string;
}

export interface LearningProgressRecord {
  id: string;
  user_id: string;
  module_id: string;
  lesson_id: string;
  completed_at: string;
}

export interface LearningModuleProgressSummary {
  moduleId: string;
  completedLessonCount: number;
  totalAvailableLessons: number;
  progressPct: number;
  status: 'not_started' | 'in_progress' | 'completed';
  completedLessonIds: string[];
}

export interface LearningContinueTarget {
  moduleId: string;
  moduleTitle: string;
  lessonId: string;
  lessonTitle: string;
  reason: 'next_incomplete' | 'first_lesson';
}

export interface LearningProgressResponse {
  source: LearningContentSource;
  records: LearningProgressRecord[];
  moduleProgress: LearningModuleProgressSummary[];
  overall: {
    completedLessonCount: number;
    totalAvailableLessons: number;
    progressPct: number;
    completedModuleCount: number;
    totalAvailableModules: number;
  };
  continueLearning: LearningContinueTarget | null;
  retrievedAt: string;
}

/* ============================================================================
 * Prompt 40 — Task B: SafeRide Women-Focused Shared Mobility
 * ============================================================================ */

export type SafeRideStatus = 'available' | 'cancelled' | 'completed';

export type SafeRideBookingStatus =
  | 'requested'
  | 'accepted'
  | 'declined'
  | 'cancelled'
  | 'completed';

export const SAFERIDE_REPORT_REASONS = [
  'safety_concern',
  'harassment_or_conduct',
  'privacy_violation',
  'no_show_or_cancellation',
  'false_listing',
  'other',
] as const;

export type SafeRideReportReason = (typeof SAFERIDE_REPORT_REASONS)[number];

export interface SafeRideProfile {
  user_id: string;
  display_name: string;
  community_opt_in: boolean;
  eligibility_self_attested: boolean;
  eligibility_attested_at: string | null;
  guidelines_accepted_at: string | null;
  vehicle_summary: string | null;
  created_at: string;
  updated_at: string;
}

export interface SafeRideProfileInput {
  display_name: string;
  community_opt_in: boolean;
  eligibility_self_attested: boolean;
  guidelines_accepted: boolean;
  vehicle_summary?: string | null;
}

export interface SafeRideOffer {
  id: string;
  driver_user_id: string;
  driver_display_name: string;
  departure_area: string;
  destination_area: string;
  departure_date: string;
  departure_time: string;
  estimated_departure_at: string;
  seats_total: number;
  seats_available: number;
  vehicle_info: string | null;
  notes: string | null;
  status: SafeRideStatus;
  is_demo_data: boolean;
  cancelled_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SafeRideBooking {
  id: string;
  ride_id: string;
  passenger_user_id: string;
  passenger_display_name: string;
  seats_requested: number;
  status: SafeRideBookingStatus;
  note: string | null;
  decided_at: string | null;
  cancelled_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SafeRideOfferWithRequests extends SafeRideOffer {
  requests: SafeRideBooking[];
}

export interface SafeRideBookingWithRide extends SafeRideBooking {
  ride: Pick<
    SafeRideOffer,
    | 'id'
    | 'driver_display_name'
    | 'departure_area'
    | 'destination_area'
    | 'departure_date'
    | 'departure_time'
    | 'estimated_departure_at'
    | 'seats_total'
    | 'seats_available'
    | 'vehicle_info'
    | 'notes'
    | 'status'
  > | null;
}

export interface SafeRideReportRecord {
  id: string;
  reporter_user_id: string;
  ride_id: string | null;
  booking_id: string | null;
  reason_category: SafeRideReportReason;
  details: string;
  status: 'submitted' | 'under_review' | 'closed';
  created_at: string;
  updated_at: string;
}

export interface SavedConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  topic: string;
  label: string;
  citations: { title: string; source_name: string; source_url: string }[];
  notice?: string;
}
export interface SavedConversationSummary {
  id: string;
  title: string;
  created_at: string;
}
export interface SavedConversationRecord extends SavedConversationSummary {
  messages: SavedConversationMessage[];
}
