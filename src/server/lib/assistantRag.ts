import { FieldPath } from 'firebase-admin/firestore';
import type {
  AnyVerifiedResource,
  AssistantTopic,
  FirestoreResourceCollection,
} from '../../types/safestride.js';
import {
  validateAndNormalizeResourceDoc,
  type FirestoreDatabaseLike,
} from './firestoreValidation.js';
import { sanitizeUntrustedText } from './assistantSafety.js';

const ALL_RESOURCE_COLLECTIONS: readonly FirestoreResourceCollection[] = [
  'awareness_articles',
  'self_defence_resources',
  'pcos_resources',
  'gbv_support_resources',
  'helplines',
];

const TOPIC_DEFAULT_COLLECTIONS: Record<
  AssistantTopic,
  readonly FirestoreResourceCollection[]
> = {
  'Safety Guidance': ['self_defence_resources', 'awareness_articles', 'helplines'],
  'PCOS Education': ['pcos_resources'],
  'GBV Resources': ['gbv_support_resources', 'helplines', 'awareness_articles'],
  'General Wellbeing': ['awareness_articles', 'pcos_resources', 'self_defence_resources'],
  'App Navigation': ['awareness_articles', 'gbv_support_resources'],
};

const STOPWORDS = new Set([
  'a',
  'about',
  'an',
  'and',
  'are',
  'as',
  'at',
  'available',
  'be',
  'by',
  'can',
  'could',
  'do',
  'does',
  'for',
  'from',
  'give',
  'has',
  'have',
  'how',
  'i',
  'in',
  'is',
  'it',
  'me',
  'my',
  'need',
  'of',
  'on',
  'or',
  'please',
  'should',
  'some',
  'tell',
  'that',
  'the',
  'there',
  'to',
  'want',
  'what',
  'when',
  'where',
  'which',
  'who',
  'why',
  'with',
  'would',
  'you',
  'your',
]);

const MAX_DOCS_SCANNED_PER_COLLECTION = 6;
const MAX_RETURNED_RESOURCES = 4;

export interface VerifiedRagContext {
  resources: AnyVerifiedResource[];
  allowedUrls: Set<string>;
  contextBlock: string;
  insufficientVerifiedContext: boolean;
  firestoreUnavailable: boolean;
  excludedInvalidCount: number;
}

export function extractQueryKeywords(queryText: string): string[] {
  const tokens = queryText
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
  return Array.from(new Set(tokens)).slice(0, 16);
}

const KEYWORD_EXPANSIONS: Record<string, readonly string[]> = {
  pcos: ['polycystic', 'ovary', 'ovarian'],
  period: ['periods', 'menstrual', 'cycle'],
  periods: ['period', 'menstrual', 'cycle'],
  menstrual: ['period', 'periods', 'cycle'],
  diagnose: ['diagnosis', 'diagnostic', 'assess', 'assessment'],
  diagnosis: ['diagnose', 'diagnostic', 'assess', 'assessment'],
  symptom: ['symptoms'],
  symptoms: ['symptom'],
  defence: ['defense'],
  defense: ['defence'],
  counselling: ['counseling'],
  counseling: ['counselling'],
  helpline: ['hotline', 'helplines'],
  helplines: ['helpline', 'hotline'],
  service: ['services', 'support'],
  services: ['service', 'support'],
  hormone: ['hormones', 'hormonal', 'androgen'],
  hormones: ['hormone', 'hormonal', 'androgen'],
};

function expandKeywordVariants(kw: string): string[] {
  const extra = KEYWORD_EXPANSIONS[kw] ?? [];
  return [kw, ...extra];
}

export function selectTargetCollections(
  queryText: string,
  topic: AssistantTopic,
  emergencyTriggered: boolean
): FirestoreResourceCollection[] {
  if (emergencyTriggered) {
    return ['helplines', 'gbv_support_resources'];
  }

  const lower = queryText.toLowerCase();

  const isPcosDomain =
    /\b(pcos|polycystic|ovary|ovaries|ovarian|menstrual|period|periods|cycle|cycles|ultrasound|acne|hirsutism|insulin|metformin|spironolactone|clomiphene|letrozole|hormone|hormonal|androgen|fertility)\b/.test(
      lower
    );

  const isSupportDirectoryDomain =
    /\b(helpline|helplines|hotline|hotlines|support\s+services?|support\s+line|crisis\s+support|domestic\s+(?:abuse|violence)|phone\s+number|116\s?016|hilfetelefon|999|refuge|silent\s+solution|911|110|112|shelter|counselling|counseling)\b/.test(
      lower
    );

  const isSelfDefenceDomain =
    /\b(self[- ]?defence|self[- ]?defense|safety\s+plan(?:ning)?|personal\s+safety|commut(?:e|ing)|boundary|boundaries|escape|trusted\s+contacts?)\b/.test(
      lower
    );

  const isAwarenessDomain =
    /\b(digital\s+safety|privacy|device|bystander|harassment|financial\s+abuse|violence\s+against\s+women|gbv|who\s+guidance|awareness|first[- ]line\s+support)\b/.test(
      lower
    );

  // Question domain semantics override the frontend topic selector.
  // Specifically, PCOS / reproductive health questions must scope strictly to pcos_resources
  // unless the user explicitly asks about GBV support or safety topics as well.
  if (isPcosDomain && !isSupportDirectoryDomain && !isSelfDefenceDomain && !isAwarenessDomain) {
    return ['pcos_resources'];
  }

  const semanticCollections = new Set<FirestoreResourceCollection>();
  if (isPcosDomain) {
    semanticCollections.add('pcos_resources');
  }
  if (isSupportDirectoryDomain) {
    semanticCollections.add('helplines');
    semanticCollections.add('gbv_support_resources');
  }
  if (isSelfDefenceDomain) {
    semanticCollections.add('self_defence_resources');
  }
  if (isAwarenessDomain) {
    semanticCollections.add('awareness_articles');
    if (/\b(gbv|domestic|abuse|violence)\b/.test(lower)) {
      semanticCollections.add('gbv_support_resources');
    }
  }

  if (semanticCollections.size > 0) {
    return Array.from(semanticCollections)
      .filter((c) => ALL_RESOURCE_COLLECTIONS.includes(c))
      .slice(0, 3);
  }

  // Secondary fallback hint: only use topic defaults when the query has no explicit domain keywords
  return Array.from(TOPIC_DEFAULT_COLLECTIONS[topic])
    .filter((c) => ALL_RESOURCE_COLLECTIONS.includes(c))
    .slice(0, 3);
}

function getDocCountryRegion(doc: AnyVerifiedResource): string {
  if (doc.collection === 'helplines') {
    return doc.country_or_region.toLowerCase();
  }
  if (doc.collection === 'gbv_support_resources') {
    return doc.region.toLowerCase();
  }
  return '';
}

function scoreResourceRelevance(
  doc: AnyVerifiedResource,
  keywords: string[],
  allowedCountries: string[],
  emergencyTriggered: boolean
): number {
  const docRegion = getDocCountryRegion(doc);

  // Strict country scoping for country-specific helplines & GBV support resources
  if (allowedCountries.length > 0 && docRegion) {
    const isGlobal =
      docRegion.includes('international') || docRegion.includes('global');
    const matchesAllowed = allowedCountries.some((c) =>
      docRegion.includes(c.toLowerCase())
    );
    if (!isGlobal && !matchesAllowed) {
      return -1;
    }
  }

  let score = 0;
  const titleLower = doc.title.toLowerCase();
  const summaryLower = doc.summary.toLowerCase();
  const tagsLower = doc.tags.map((t) => t.toLowerCase());
  const haystack = [
    doc.title,
    doc.summary,
    doc.content,
    doc.category,
    doc.source_name,
    ...doc.tags,
    docRegion,
  ]
    .join(' ')
    .toLowerCase();

  let keywordHits = 0;
  for (const kw of keywords) {
    const variants = expandKeywordVariants(kw);
    if (variants.some((v) => titleLower.includes(v))) {
      score += 4;
      keywordHits += 1;
    } else if (variants.some((v) => tagsLower.some((t) => t.includes(v)))) {
      score += 3;
      keywordHits += 1;
    } else if (variants.some((v) => summaryLower.includes(v))) {
      score += 2;
      keywordHits += 1;
    } else if (variants.some((v) => haystack.includes(v))) {
      score += 1;
      keywordHits += 1;
    }
  }

  // Country match boost ONLY when there is a country-specific match
  if (allowedCountries.length > 0 && docRegion) {
    const matchesAllowed = allowedCountries.some((c) =>
      docRegion.includes(c.toLowerCase())
    );
    if (matchesAllowed) {
      score += emergencyTriggered ? 8 : 6;
    }
  }

  // Require real relevance (either keyword overlap or emergency country match)
  if (keywordHits === 0 && !(emergencyTriggered && allowedCountries.length > 0 && docRegion)) {
    return 0;
  }

  return score;
}

function formatResourceForContext(doc: AnyVerifiedResource): string {
  const lines = [
    `[VERIFIED_RESOURCE_DATA id="${doc.id}" collection="${doc.collection}"]`,
    `Title: ${sanitizeUntrustedText(doc.title, 180)}`,
    `Source: ${sanitizeUntrustedText(doc.source_name, 140)}`,
    `URL: ${doc.source_url}`,
    `LastVerified: ${doc.last_verified_at}`,
    `Summary: ${sanitizeUntrustedText(doc.summary, 320)}`,
    `Excerpt: ${sanitizeUntrustedText(doc.content, 420)}`,
  ];

  if (doc.collection === 'helplines') {
    lines.push(
      `Region: ${sanitizeUntrustedText(doc.country_or_region, 80)}`,
      `Phone: ${doc.phone_number} (${sanitizeUntrustedText(doc.availability, 80)})`
    );
  } else if (doc.collection === 'gbv_support_resources') {
    lines.push(
      `Region: ${sanitizeUntrustedText(doc.region, 80)}`,
      `Scope: ${sanitizeUntrustedText(doc.support_scope, 220)}`
    );
  } else if (doc.collection === 'pcos_resources') {
    lines.push(`MedicalDisclaimer: ${sanitizeUntrustedText(doc.medical_disclaimer, 220)}`);
  } else if (doc.collection === 'self_defence_resources') {
    lines.push(`SafetyNote: ${sanitizeUntrustedText(doc.safety_note, 220)}`);
  }

  lines.push('[/VERIFIED_RESOURCE_DATA]');
  return lines.join('\n');
}

export async function retrieveVerifiedFirestoreContext(params: {
  db: FirestoreDatabaseLike | null;
  queryText: string;
  topic: AssistantTopic;
  detectedCountry: string | null;
  detectedCountries?: string[];
  emergencyTriggered: boolean;
}): Promise<VerifiedRagContext> {
  const {
    db,
    queryText,
    topic,
    detectedCountry,
    detectedCountries,
    emergencyTriggered,
  } = params;

  const allowedCountries =
    detectedCountries && detectedCountries.length > 0
      ? detectedCountries
      : detectedCountry
        ? [detectedCountry]
        : [];

  if (!db) {
    return {
      resources: [],
      allowedUrls: new Set(),
      contextBlock: '',
      insufficientVerifiedContext: true,
      firestoreUnavailable: true,
      excludedInvalidCount: 0,
    };
  }

  const targetCollections = selectTargetCollections(queryText, topic, emergencyTriggered);
  const keywords = extractQueryKeywords(queryText);

  const candidates: AnyVerifiedResource[] = [];
  let excludedInvalidCount = 0;

  try {
    const queryResults = await Promise.all(
      targetCollections.map(async (collection) => {
        const snapshot = await db
          .collection(collection)
          .where('is_published', '==', true)
          .where('is_synthetic', '==', false)
          .where('verification_status', '==', 'verified')
          .orderBy('last_verified_at', 'desc')
          .orderBy(FieldPath.documentId(), 'desc')
          .limit(MAX_DOCS_SCANNED_PER_COLLECTION)
          .get();

        return { collection, docs: snapshot.docs };
      })
    );

    for (const { collection, docs } of queryResults) {
      for (const docSnap of docs) {
        const validated = validateAndNormalizeResourceDoc(
          collection,
          docSnap.id,
          docSnap.data()
        );
        if (validated.ok) {
          candidates.push(validated.resource);
        } else {
          excludedInvalidCount += 1;
        }
      }
    }
  } catch {
    return {
      resources: [],
      allowedUrls: new Set(),
      contextBlock: '',
      insufficientVerifiedContext: true,
      firestoreUnavailable: true,
      excludedInvalidCount,
    };
  }

  const ranked = candidates
    .map((doc) => ({
      doc,
      score: scoreResourceRelevance(doc, keywords, allowedCountries, emergencyTriggered),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RETURNED_RESOURCES)
    .map((entry) => entry.doc);

  const allowedUrls = new Set<string>();
  for (const doc of ranked) {
    allowedUrls.add(doc.source_url);
    if (doc.collection === 'gbv_support_resources' && doc.access_url) {
      allowedUrls.add(doc.access_url);
    }
    if (doc.collection === 'helplines' && doc.chat_url) {
      allowedUrls.add(doc.chat_url);
    }
  }

  const contextBlock = ranked.map(formatResourceForContext).join('\n\n');

  return {
    resources: ranked,
    allowedUrls,
    contextBlock,
    insufficientVerifiedContext: ranked.length === 0,
    firestoreUnavailable: false,
    excludedInvalidCount,
  };
}
