import { FieldPath } from 'firebase-admin/firestore';
import type {
  AnyVerifiedResource,
  AwarenessCategory,
  FirestoreResourceCollection,
  GbvSupportCategory,
  HelplineCategory,
  PcosCategory,
  ResourceListResponse,
  SelfDefenceCategory,
  VerifiedAwarenessArticle,
  VerifiedGbvSupportResource,
  VerifiedHelplineResource,
  VerifiedPcosResource,
  VerifiedSelfDefenceResource,
} from '../../types/safestride.js';

export const DEFAULT_RESOURCE_LIMIT = 10;
export const MAX_RESOURCE_LIMIT = 20;
export const MAX_FUTURE_CLOCK_SKEW_MS = 5 * 60 * 1000;
export const EXCLUDED_TEST_DOC_IDS = new Set(['demo_awareness_001']);

export const AWARENESS_CATEGORIES: readonly AwarenessCategory[] = [
  'personal_safety',
  'digital_safety',
  'legal_rights',
  'bystander_action',
  'financial_autonomy',
];

export const SELF_DEFENCE_CATEGORIES: readonly SelfDefenceCategory[] = [
  'situational_awareness',
  'verbal_boundaries',
  'physical_escape',
  'safety_planning',
];

export const PCOS_CATEGORIES: readonly PcosCategory[] = [
  'overview',
  'symptoms',
  'diagnosis',
  'nutrition_lifestyle',
  'clinical_care',
  'mental_wellbeing',
];

export const GBV_SUPPORT_CATEGORIES: readonly GbvSupportCategory[] = [
  'crisis_support',
  'counseling',
  'legal_aid',
  'medical_shelter',
  'safety_planning',
];

export const HELPLINE_CATEGORIES: readonly HelplineCategory[] = [
  'national_hotline',
  'sexual_assault_support',
  'domestic_violence',
  'legal_aid',
  'medical_emergency_referral',
];

const COLLECTION_CATEGORIES: Record<FirestoreResourceCollection, readonly string[]> = {
  awareness_articles: AWARENESS_CATEGORIES,
  self_defence_resources: SELF_DEFENCE_CATEGORIES,
  pcos_resources: PCOS_CATEGORIES,
  gbv_support_resources: GBV_SUPPORT_CATEGORIES,
  helplines: HELPLINE_CATEGORIES,
};

const LANGUAGE_REGEX = /^[a-z]{2}(?:-[a-z0-9]{2,8})?$/;
const CURSOR_REGEX = /^[A-Za-z0-9_-]{1,128}$/;
const PHONE_REGEX = /^[+0-9 ()-]{3,30}$/;
const TEXT_LINE_REGEX = /^[A-Za-z0-9 +()/-]{3,60}$/;
const IPV4_LITERAL_REGEX = /^\d{1,3}(?:\.\d{1,3}){3}$/;

const DISALLOWED_HOSTNAMES = new Set([
  'example.test',
  'example.com',
  'example.org',
  'example.net',
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
]);

const PLACEHOLDER_LOCATION_VALUES = new Set([
  'tbd',
  'n/a',
  'na',
  'none',
  'unknown',
  'test',
  'example',
  'placeholder',
  'sample',
  'demo',
]);

export interface ParsedResourceQuery {
  limit: number;
  cursor: string | null;
  language: string | null;
  category: string | null;
}

export function parseResourceListQuery(
  rawQuery: Record<string, unknown>,
  collection: FirestoreResourceCollection
): { ok: true; value: ParsedResourceQuery } | { ok: false; error: string } {
  const allowedKeys = new Set(['limit', 'cursor', 'language', 'category']);
  for (const key of Object.keys(rawQuery)) {
    if (!allowedKeys.has(key)) {
      return {
        ok: false,
        error: `Unsupported query parameter "${key}". Permitted parameters: limit, cursor, language, category.`,
      };
    }
  }

  let limit = DEFAULT_RESOURCE_LIMIT;
  if (rawQuery.limit !== undefined) {
    if (typeof rawQuery.limit !== 'string' || !/^\d+$/.test(rawQuery.limit.trim())) {
      return {
        ok: false,
        error: `Parameter "limit" must be an integer between 1 and ${MAX_RESOURCE_LIMIT}.`,
      };
    }
    const parsedLimit = Number(rawQuery.limit.trim());
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > MAX_RESOURCE_LIMIT) {
      return {
        ok: false,
        error: `Parameter "limit" must be between 1 and ${MAX_RESOURCE_LIMIT}.`,
      };
    }
    limit = parsedLimit;
  }

  let cursor: string | null = null;
  if (rawQuery.cursor !== undefined && rawQuery.cursor !== '') {
    if (typeof rawQuery.cursor !== 'string' || !CURSOR_REGEX.test(rawQuery.cursor.trim())) {
      return {
        ok: false,
        error: 'Parameter "cursor" must be a valid alphanumeric document identifier.',
      };
    }
    cursor = rawQuery.cursor.trim();
  }

  let language: string | null = null;
  if (rawQuery.language !== undefined && rawQuery.language !== '') {
    if (typeof rawQuery.language !== 'string') {
      return { ok: false, error: 'Parameter "language" must be text.' };
    }
    const normalizedLang = rawQuery.language.trim().toLowerCase();
    if (!LANGUAGE_REGEX.test(normalizedLang)) {
      return {
        ok: false,
        error: 'Parameter "language" must be a valid lowercase language code (e.g., "en", "fr", "sw").',
      };
    }
    language = normalizedLang;
  }

  let category: string | null = null;
  if (rawQuery.category !== undefined && rawQuery.category !== '') {
    if (typeof rawQuery.category !== 'string') {
      return { ok: false, error: 'Parameter "category" must be text.' };
    }
    const normalizedCat = rawQuery.category.trim().toLowerCase();
    const allowedCategories = COLLECTION_CATEGORIES[collection];
    if (!allowedCategories.includes(normalizedCat)) {
      return {
        ok: false,
        error: `Invalid category "${normalizedCat}" for ${collection}. Allowed categories: ${allowedCategories.join(', ')}.`,
      };
    }
    category = normalizedCat;
  }

  return {
    ok: true,
    value: { limit, cursor, language, category },
  };
}

export function toIsoDateString(value: unknown): string | null {
  if (value === null || value === undefined) return null;

  let date: Date | null = null;

  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    date = new Date(trimmed);
  } else if (
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    const converted = (value as { toDate: () => unknown }).toDate();
    if (converted instanceof Date) {
      date = converted;
    }
  } else if (
    typeof value === 'object' &&
    '_seconds' in value &&
    typeof (value as { _seconds?: unknown })._seconds === 'number'
  ) {
    const secs = (value as { _seconds: number })._seconds;
    const nanos =
      '_nanoseconds' in value &&
      typeof (value as { _nanoseconds?: unknown })._nanoseconds === 'number'
        ? (value as { _nanoseconds: number })._nanoseconds
        : 0;
    date = new Date(secs * 1000 + Math.floor(nanos / 1_000_000));
  }

  if (!date || Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString();
}

export function isSafeVerifiedHttpsUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') {
    return false;
  }

  if (parsed.username || parsed.password) {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || !host.includes('.')) {
    return false;
  }
  if (IPV4_LITERAL_REGEX.test(host) || host.startsWith('[') || host.includes(':')) {
    return false;
  }
  if (
    DISALLOWED_HOSTNAMES.has(host) ||
    host.endsWith('.test') ||
    host.endsWith('.local') ||
    host.endsWith('.localhost') ||
    host.endsWith('.example')
  ) {
    return false;
  }
  return true;
}

function readRequiredString(raw: unknown, maxLength: number): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  return trimmed;
}

function readStringArray(
  raw: unknown,
  minItems: number,
  maxItems: number,
  maxItemLength: number
): string[] | null {
  if (!Array.isArray(raw)) return null;
  if (raw.length < minItems || raw.length > maxItems) return null;
  const normalized: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') return null;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > maxItemLength) return null;
    normalized.push(trimmed);
  }
  return normalized;
}

function isValidHelplinePhone(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!PHONE_REGEX.test(trimmed)) return false;

  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length < 3 || digitsOnly.length > 20) {
    return false;
  }

  // Reject North American fictional 555-01xx range and repeated-zero placeholders
  if (/^1?55501\d{2}$/.test(digitsOnly)) {
    return false;
  }
  if (/^0+$/.test(digitsOnly)) {
    return false;
  }

  return true;
}

function isValidHelplineTextLine(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!TEXT_LINE_REGEX.test(trimmed)) return false;

  const lower = trimmed.toLowerCase();
  if (
    lower.includes('http') ||
    lower.includes('www.') ||
    PLACEHOLDER_LOCATION_VALUES.has(lower) ||
    lower.includes('example') ||
    lower.includes('placeholder')
  ) {
    return false;
  }

  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length < 3 || digitsOnly.length > 20) {
    return false;
  }
  if (/^1?55501\d{2}$/.test(digitsOnly) || /^0+$/.test(digitsOnly)) {
    return false;
  }

  return true;
}

export function validateAndNormalizeResourceDoc(
  collection: FirestoreResourceCollection,
  docId: string,
  rawData: unknown,
  nowMs: number = Date.now()
): { ok: true; resource: AnyVerifiedResource } | { ok: false; reason: string } {
  if (!docId || EXCLUDED_TEST_DOC_IDS.has(docId)) {
    return { ok: false, reason: 'excluded_or_empty_doc_id' };
  }

  if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
    return { ok: false, reason: 'invalid_document_shape' };
  }

  const data = rawData as Record<string, unknown>;

  if (data.is_published !== true) {
    return { ok: false, reason: 'not_published' };
  }
  if (data.is_synthetic !== false) {
    return { ok: false, reason: 'synthetic_record_excluded' };
  }
  if (data.verification_status !== 'verified') {
    return { ok: false, reason: 'not_verified' };
  }

  const title = readRequiredString(data.title, 240);
  const summary = readRequiredString(data.summary, 1000);
  const content = readRequiredString(data.content, 20000);
  const category = readRequiredString(data.category, 80)?.toLowerCase() ?? null;
  const sourceName = readRequiredString(data.source_name, 200);
  const language = readRequiredString(data.language, 20)?.toLowerCase() ?? null;

  if (!title || !summary || !content || !category || !sourceName || !language) {
    return { ok: false, reason: 'missing_required_base_string' };
  }

  if (!COLLECTION_CATEGORIES[collection].includes(category)) {
    return { ok: false, reason: 'invalid_category_for_collection' };
  }

  if (!LANGUAGE_REGEX.test(language)) {
    return { ok: false, reason: 'invalid_language_code' };
  }

  if (!isSafeVerifiedHttpsUrl(data.source_url)) {
    return { ok: false, reason: 'invalid_or_placeholder_source_url' };
  }
  const sourceUrl = data.source_url.trim();

  const tags = readStringArray(data.tags, 1, 20, 60);
  if (!tags) {
    return { ok: false, reason: 'invalid_tags' };
  }

  const createdAt = toIsoDateString(data.created_at);
  const updatedAt = toIsoDateString(data.updated_at);
  const lastVerifiedAt = toIsoDateString(data.last_verified_at);

  if (!createdAt || !updatedAt || !lastVerifiedAt) {
    return { ok: false, reason: 'missing_or_invalid_timestamp' };
  }

  const createdMs = Date.parse(createdAt);
  const updatedMs = Date.parse(updatedAt);
  const verifiedMs = Date.parse(lastVerifiedAt);
  const maxAllowedMs = nowMs + MAX_FUTURE_CLOCK_SKEW_MS;

  if (createdMs > maxAllowedMs || updatedMs > maxAllowedMs || verifiedMs > maxAllowedMs) {
    return { ok: false, reason: 'future_timestamp_rejected' };
  }
  if (updatedMs < createdMs) {
    return { ok: false, reason: 'updated_before_created' };
  }

  const base = {
    id: docId,
    title,
    summary,
    content,
    source_name: sourceName,
    source_url: sourceUrl,
    language,
    tags,
    verification_status: 'verified' as const,
    is_published: true as const,
    is_synthetic: false as const,
    created_at: createdAt,
    updated_at: updatedAt,
    last_verified_at: lastVerifiedAt,
  };

  if (collection === 'awareness_articles') {
    let keyTakeaways: string[] | undefined;
    if (data.key_takeaways !== undefined) {
      const parsed = readStringArray(data.key_takeaways, 1, 15, 400);
      if (!parsed) return { ok: false, reason: 'invalid_key_takeaways' };
      keyTakeaways = parsed;
    }

    let readMinutes: number | undefined;
    if (data.read_minutes !== undefined) {
      if (
        typeof data.read_minutes !== 'number' ||
        !Number.isInteger(data.read_minutes) ||
        data.read_minutes < 1 ||
        data.read_minutes > 120
      ) {
        return { ok: false, reason: 'invalid_read_minutes' };
      }
      readMinutes = data.read_minutes;
    }

    const article: VerifiedAwarenessArticle = {
      ...base,
      collection: 'awareness_articles',
      category: category as AwarenessCategory,
      ...(keyTakeaways ? { key_takeaways: keyTakeaways } : {}),
      ...(readMinutes !== undefined ? { read_minutes: readMinutes } : {}),
    };
    return { ok: true, resource: article };
  }

  if (collection === 'self_defence_resources') {
    const skillLevel =
      typeof data.skill_level === 'string' ? data.skill_level.trim().toLowerCase() : '';
    if (
      skillLevel !== 'beginner' &&
      skillLevel !== 'intermediate' &&
      skillLevel !== 'all_levels'
    ) {
      return { ok: false, reason: 'invalid_skill_level' };
    }

    const steps = readStringArray(data.steps, 1, 15, 500);
    const safetyNote = readRequiredString(data.safety_note, 1000);
    if (!steps || !safetyNote) {
      return { ok: false, reason: 'invalid_self_defence_fields' };
    }

    let durationMinutes: number | undefined;
    if (data.duration_minutes !== undefined) {
      if (
        typeof data.duration_minutes !== 'number' ||
        !Number.isInteger(data.duration_minutes) ||
        data.duration_minutes < 1 ||
        data.duration_minutes > 180
      ) {
        return { ok: false, reason: 'invalid_duration_minutes' };
      }
      durationMinutes = data.duration_minutes;
    }

    const moduleResource: VerifiedSelfDefenceResource = {
      ...base,
      collection: 'self_defence_resources',
      category: category as SelfDefenceCategory,
      skill_level: skillLevel,
      steps,
      safety_note: safetyNote,
      ...(durationMinutes !== undefined ? { duration_minutes: durationMinutes } : {}),
    };
    return { ok: true, resource: moduleResource };
  }

  if (collection === 'pcos_resources') {
    const medicalDisclaimer = readRequiredString(data.medical_disclaimer, 1500);
    if (!medicalDisclaimer) {
      return { ok: false, reason: 'missing_medical_disclaimer' };
    }

    let keyPoints: string[] | undefined;
    if (data.key_points !== undefined) {
      const parsed = readStringArray(data.key_points, 1, 15, 400);
      if (!parsed) return { ok: false, reason: 'invalid_key_points' };
      keyPoints = parsed;
    }

    const pcosResource: VerifiedPcosResource = {
      ...base,
      collection: 'pcos_resources',
      category: category as PcosCategory,
      medical_disclaimer: medicalDisclaimer,
      ...(keyPoints ? { key_points: keyPoints } : {}),
    };
    return { ok: true, resource: pcosResource };
  }

  if (collection === 'gbv_support_resources') {
    const region = readRequiredString(data.region, 160);
    const supportScope = readRequiredString(data.support_scope, 500);
    if (
      !region ||
      !supportScope ||
      PLACEHOLDER_LOCATION_VALUES.has(region.toLowerCase())
    ) {
      return { ok: false, reason: 'invalid_gbv_support_fields' };
    }

    let accessUrl: string | undefined;
    if (data.access_url !== undefined && data.access_url !== null) {
      if (!isSafeVerifiedHttpsUrl(data.access_url)) {
        return { ok: false, reason: 'invalid_access_url' };
      }
      accessUrl = data.access_url.trim();
    }

    const gbvResource: VerifiedGbvSupportResource = {
      ...base,
      collection: 'gbv_support_resources',
      category: category as GbvSupportCategory,
      region,
      support_scope: supportScope,
      ...(accessUrl ? { access_url: accessUrl } : {}),
    };
    return { ok: true, resource: gbvResource };
  }

  // collection === 'helplines'
  const countryOrRegion = readRequiredString(data.country_or_region, 160);
  const availability = readRequiredString(data.availability, 120);
  if (
    !countryOrRegion ||
    !availability ||
    PLACEHOLDER_LOCATION_VALUES.has(countryOrRegion.toLowerCase()) ||
    PLACEHOLDER_LOCATION_VALUES.has(availability.toLowerCase())
  ) {
    return { ok: false, reason: 'invalid_helpline_region_or_availability' };
  }

  if (!isValidHelplinePhone(data.phone_number)) {
    return { ok: false, reason: 'invalid_helpline_phone_number' };
  }
  const phoneNumber = data.phone_number.trim().replace(/\s+/g, ' ');

  let isTollFree: boolean | undefined;
  if (data.is_toll_free !== undefined) {
    if (typeof data.is_toll_free !== 'boolean') {
      return { ok: false, reason: 'invalid_is_toll_free' };
    }
    isTollFree = data.is_toll_free;
  }

  let textLine: string | undefined;
  if (data.text_line !== undefined && data.text_line !== null) {
    if (!isValidHelplineTextLine(data.text_line)) {
      return { ok: false, reason: 'invalid_text_line' };
    }
    textLine = data.text_line.trim().replace(/\s+/g, ' ');
  }

  let chatUrl: string | undefined;
  if (data.chat_url !== undefined && data.chat_url !== null) {
    if (!isSafeVerifiedHttpsUrl(data.chat_url)) {
      return { ok: false, reason: 'invalid_chat_url' };
    }
    chatUrl = data.chat_url.trim();
  }

  const helpline: VerifiedHelplineResource = {
    ...base,
    collection: 'helplines',
    category: category as HelplineCategory,
    country_or_region: countryOrRegion,
    phone_number: phoneNumber,
    availability,
    ...(isTollFree !== undefined ? { is_toll_free: isTollFree } : {}),
    ...(textLine ? { text_line: textLine } : {}),
    ...(chatUrl ? { chat_url: chatUrl } : {}),
  };
  return { ok: true, resource: helpline };
}

export interface FirestoreDocSnapshotLike {
  id: string;
  exists: boolean;
  data(): Record<string, unknown> | undefined;
}

export interface FirestoreQuerySnapshotLike {
  docs: FirestoreDocSnapshotLike[];
}

export interface FirestoreQueryLike {
  where(fieldPath: string, opStr: '==', value: unknown): FirestoreQueryLike;
  orderBy(
    fieldPath: string | FieldPath,
    directionStr?: 'asc' | 'desc'
  ): FirestoreQueryLike;
  startAfter(snapshot: FirestoreDocSnapshotLike): FirestoreQueryLike;
  limit(limit: number): FirestoreQueryLike;
  get(): Promise<FirestoreQuerySnapshotLike>;
}

export interface FirestoreCollectionRefLike extends FirestoreQueryLike {
  doc(documentPath: string): {
    get(): Promise<FirestoreDocSnapshotLike>;
  };
}

export interface FirestoreDatabaseLike {
  collection(collectionPath: string): FirestoreCollectionRefLike;
}

export type QueryVerifiedCollectionResult =
  | { ok: true; data: ResourceListResponse<AnyVerifiedResource> }
  | { ok: false; status: 400 | 503; code: string; error: string };

function cursorMatchesQueryFilters(
  cursorSnap: FirestoreDocSnapshotLike,
  params: ParsedResourceQuery
): boolean {
  if (!cursorSnap.exists || EXCLUDED_TEST_DOC_IDS.has(cursorSnap.id)) {
    return false;
  }
  const data = cursorSnap.data();
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return false;
  }

  if (
    data.is_published !== true ||
    data.is_synthetic !== false ||
    data.verification_status !== 'verified'
  ) {
    return false;
  }

  if (!toIsoDateString(data.last_verified_at)) {
    return false;
  }

  if (params.language) {
    const docLang =
      typeof data.language === 'string' ? data.language.trim().toLowerCase() : '';
    if (docLang !== params.language) {
      return false;
    }
  }

  if (params.category) {
    const docCat =
      typeof data.category === 'string' ? data.category.trim().toLowerCase() : '';
    if (docCat !== params.category) {
      return false;
    }
  }

  return true;
}

export async function queryVerifiedFirestoreResources(
  db: FirestoreDatabaseLike,
  collection: FirestoreResourceCollection,
  params: ParsedResourceQuery
): Promise<QueryVerifiedCollectionResult> {
  const colRef = db.collection(collection);

  let query: FirestoreQueryLike = colRef
    .where('is_published', '==', true)
    .where('is_synthetic', '==', false)
    .where('verification_status', '==', 'verified');

  if (params.language) {
    query = query.where('language', '==', params.language);
  }
  if (params.category) {
    query = query.where('category', '==', params.category);
  }

  // Secondary FieldPath.documentId() order guarantees deterministic pagination
  // when multiple documents share the exact same last_verified_at timestamp.
  query = query
    .orderBy('last_verified_at', 'desc')
    .orderBy(FieldPath.documentId(), 'desc');

  if (params.cursor) {
    if (EXCLUDED_TEST_DOC_IDS.has(params.cursor)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_CURSOR',
        error: 'The requested pagination cursor is not eligible for this query.',
      };
    }

    const cursorSnapshot = await colRef.doc(params.cursor).get();
    if (!cursorMatchesQueryFilters(cursorSnapshot, params)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_CURSOR',
        error:
          'The requested pagination cursor was not found in this collection or does not match the active filters.',
      };
    }

    query = query.startAfter(cursorSnapshot);
  }

  const snapshot = await query.limit(params.limit + 1).get();
  const hasMore = snapshot.docs.length > params.limit;
  const pageDocs = hasMore ? snapshot.docs.slice(0, params.limit) : snapshot.docs;

  const items: AnyVerifiedResource[] = [];
  let excludedInvalidCount = 0;

  for (const docSnap of pageDocs) {
    const validation = validateAndNormalizeResourceDoc(
      collection,
      docSnap.id,
      docSnap.data()
    );
    if (validation.ok) {
      items.push(validation.resource);
    } else {
      excludedInvalidCount += 1;
    }
  }

  const lastDoc = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
  const nextCursor = hasMore && lastDoc ? lastDoc.id : null;

  return {
    ok: true,
    data: {
      collection,
      items,
      pagination: {
        limit: params.limit,
        nextCursor,
        hasMore,
      },
      filters: {
        language: params.language,
        category: params.category,
      },
      excludedInvalidCount,
      retrievedAt: new Date().toISOString(),
    },
  };
}
