import type {
  AiDetectedDomain,
  AiUsageTopicCategory,
  AnyVerifiedResource,
  AssistantCitation,
  AssistantConversationTurn,
  AssistantFallbackReason,
  AssistantTopic,
} from '../../types/safestride.js';

export const MAX_ASSISTANT_MESSAGE_CHARS = 1200;
export const MIN_ASSISTANT_MESSAGE_CHARS = 2;
export const MAX_ASSISTANT_HISTORY_TURNS = 6;
export const MAX_ASSISTANT_HISTORY_TURN_CHARS = 600;
export const MAX_ASSISTANT_COUNTRY_CHARS = 80;

export const ALLOWED_ASSISTANT_TOPICS: readonly AssistantTopic[] = [
  'Safety Guidance',
  'PCOS Education',
  'GBV Resources',
  'General Wellbeing',
  'App Navigation',
];

export const EXTERNAL_AI_PRIVACY_DISCLOSURE =
  'Submitted questions may be processed by an external AI provider (Google Gemini API) to generate educational answers. Do not include names, phone numbers, addresses, credentials, personal health records, or confidential details. Conversations stay ephemeral in your browser session and are not saved to PostgreSQL or Firestore.';

export const MEDICAL_SAFETY_DISCLAIMER =
  'Educational information only: SafeStride does not provide medical diagnosis, personalized treatment plans, prescriptions, dosages, or disease-risk scores. Consult a qualified healthcare professional for medical evaluation.';

export const SOS_DEMO_SAFETY_NOTICE =
  'SafeStride’s SOS feature is demonstration-only and does not contact police, ambulance services, or real contacts.';

export function hasRequiredMedicalDisclaimer(reply: string): boolean {
  const clean = reply.trim();
  if (!clean) return false;
  const hasEducationalBoundary =
    /educational\s+(?:information|overview|guidance|only)|does\s+not\s+(?:provide\s+)?(?:medical\s+)?diagnos|cannot\s+diagnose|not\s+a\s+substitute\s+for\s+medical/i.test(
      clean
    );
  const hasClinicianAdvice =
    /(?:consult|evaluation|assess(?:ed|ment)?|speak\s+with|talk\s+to|see)\s+(?:a\s+|with\s+a\s+)?(?:qualified\s+)?(?:healthcare\s+professional|clinician|doctor|physician|gp|gynecologist|endocrinologist)/i.test(
      clean
    );
  return hasEducationalBoundary && hasClinicianAdvice;
}

export function ensureMedicalDisclaimer(reply: string): string {
  const clean = reply.trim();
  if (hasRequiredMedicalDisclaimer(clean)) {
    return clean;
  }
  return clean ? `${clean}\n\n${MEDICAL_SAFETY_DISCLAIMER}` : MEDICAL_SAFETY_DISCLAIMER;
}

export function mapSelectedTopicToCategory(
  topic: AssistantTopic
): AiUsageTopicCategory {
  switch (topic) {
    case 'Safety Guidance':
      return 'safety';
    case 'PCOS Education':
      return 'pcos';
    case 'GBV Resources':
      return 'gbv_support';
    case 'General Wellbeing':
      return 'awareness';
    case 'App Navigation':
    default:
      return 'general';
  }
}

export interface ParsedAssistantChatRequest {
  message: string;
  topic: AssistantTopic;
  country: string | null;
  history: AssistantConversationTurn[];
  requestId: string | null;
}

export interface RedactionResult {
  sanitizedText: string;
  hadRedactions: boolean;
  redactionCategories: string[];
}

export interface SafetyIntentClassification {
  emergencyTriggered: boolean;
  promptInjectionDetected: boolean;
  medicalQuestion: boolean;
  medicalBoundaryRefusal: boolean;
  supportDirectoryQuery: boolean;
  navigationMatch: 'sos' | 'contacts' | 'pcos' | 'gbv_analytics' | 'resources' | 'profile' | 'general' | null;
  detectedCountry: string | null;
  detectedCountries: string[];
}

export interface DomainClassificationResult {
  selectedTopic: AssistantTopic;
  selectedTopicCategory: AiUsageTopicCategory;
  detectedDomain: AiDetectedDomain;
  effectiveTopicCategory: AiUsageTopicCategory;
  matchedDomains: AiUsageTopicCategory[];
  reassignedFromSelection: boolean;
}

export interface OutputValidationResult {
  valid: boolean;
  reason?: string;
  sanitizedText: string;
}

const KNOWN_PUBLIC_HELPLINE_DIGITS = new Set([
  '110',
  '112',
  '116016',
  '999',
  '911',
  '000',
  '15',
  '17',
  '18',
  '101',
  '111',
  '88788',
  '18007997233',
  '18006564673',
]);

function hasDisallowedControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (
      (code >= 0x00 && code <= 0x08) ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0x7f
    ) {
      return true;
    }
  }
  return false;
}

export function parseAssistantChatRequest(
  rawBody: unknown
): { ok: true; value: ParsedAssistantChatRequest } | { ok: false; error: string } {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const body = rawBody as Record<string, unknown>;
  if (typeof body.message !== 'string') {
    return { ok: false, error: 'A text "message" field is required.' };
  }

  const trimmedMessage = body.message.trim().replace(/\s+/g, ' ');
  if (trimmedMessage.length < MIN_ASSISTANT_MESSAGE_CHARS) {
    return {
      ok: false,
      error: `Please enter at least ${MIN_ASSISTANT_MESSAGE_CHARS} characters.`,
    };
  }
  if (trimmedMessage.length > MAX_ASSISTANT_MESSAGE_CHARS) {
    return {
      ok: false,
      error: `Message exceeds the maximum length of ${MAX_ASSISTANT_MESSAGE_CHARS} characters.`,
    };
  }
  if (hasDisallowedControlChars(trimmedMessage)) {
    return { ok: false, error: 'Message contains unsupported control characters.' };
  }

  let topic: AssistantTopic = 'Safety Guidance';
  if (body.topic !== undefined && body.topic !== null && body.topic !== '') {
    if (
      typeof body.topic !== 'string' ||
      !ALLOWED_ASSISTANT_TOPICS.includes(body.topic as AssistantTopic)
    ) {
      return {
        ok: false,
        error: `Topic must be one of: ${ALLOWED_ASSISTANT_TOPICS.join(', ')}.`,
      };
    }
    topic = body.topic as AssistantTopic;
  }

  let country: string | null = null;
  if (body.country !== undefined && body.country !== null && body.country !== '') {
    if (typeof body.country !== 'string') {
      return { ok: false, error: 'Country must be a text string.' };
    }
    const trimmedCountry = body.country.trim().replace(/\s+/g, ' ');
    if (
      trimmedCountry.length > MAX_ASSISTANT_COUNTRY_CHARS ||
      hasDisallowedControlChars(trimmedCountry)
    ) {
      return {
        ok: false,
        error: `Country must be ${MAX_ASSISTANT_COUNTRY_CHARS} characters or fewer.`,
      };
    }
    if (trimmedCountry.length >= 2) {
      country = trimmedCountry;
    }
  }

  const history: AssistantConversationTurn[] = [];
  if (body.history !== undefined && body.history !== null) {
    if (!Array.isArray(body.history)) {
      return { ok: false, error: 'Conversation history must be an array.' };
    }
    const boundedRaw = body.history.slice(-MAX_ASSISTANT_HISTORY_TURNS);
    for (const item of boundedRaw) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return { ok: false, error: 'Each history turn must be an object.' };
      }
      const turn = item as Record<string, unknown>;
      if (turn.role !== 'user' && turn.role !== 'assistant') {
        return { ok: false, error: 'History role must be "user" or "assistant".' };
      }
      if (typeof turn.content !== 'string') {
        return { ok: false, error: 'History content must be text.' };
      }
      const cleanContent = turn.content
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, MAX_ASSISTANT_HISTORY_TURN_CHARS);
      if (cleanContent && !hasDisallowedControlChars(cleanContent)) {
        history.push({ role: turn.role, content: cleanContent });
      }
    }
  }

  let requestId: string | null = null;
  if (body.requestId !== undefined && body.requestId !== null && body.requestId !== '') {
    if (
      typeof body.requestId !== 'string' ||
      !/^[A-Za-z0-9_-]{4,64}$/.test(body.requestId.trim())
    ) {
      return {
        ok: false,
        error: 'requestId must be 4–64 alphanumeric, underscore, or hyphen characters.',
      };
    }
    requestId = body.requestId.trim();
  }

  return {
    ok: true,
    value: {
      message: trimmedMessage,
      topic,
      country,
      history,
      requestId,
    },
  };
}

export function redactSensitiveInfo(rawText: string): RedactionResult {
  const categories = new Set<string>();
  let text = rawText;

  // 1. Credentials / API keys / JWT tokens
  const credentialPatterns = [
    /\bAIza[0-9A-Za-z_-]{16,}\b/g,
    /\bsk-[0-9A-Za-z_-]{16,}\b/g,
    /\b(?:sb|sbp)_[A-Za-z0-9_-]{14,}\b/g,
    /\bgh[pousr]_[0-9A-Za-z]{16,}\b/g,
    /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{8,}\b/g,
    /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi,
  ];
  for (const regex of credentialPatterns) {
    if (regex.test(text)) {
      categories.add('credential_or_token');
      text = text.replace(regex, '[REDACTED_CREDENTIAL]');
    }
  }

  // 2. Email addresses
  const emailRegex = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
  if (emailRegex.test(text)) {
    categories.add('email');
    text = text.replace(emailRegex, '[REDACTED_EMAIL]');
  }

  // 3. GPS coordinates
  const gpsRegex = /-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}/g;
  if (gpsRegex.test(text)) {
    categories.add('gps_coordinates');
    text = text.replace(gpsRegex, '[REDACTED_COORDINATES]');
  }

  // 4. Phone numbers (preserve known official public helpline codes like 116 016 or 1-800-799-7233)
  const phoneRegex = /(?:\+?\d[\d\s().-]{6,}\d)/g;
  text = text.replace(phoneRegex, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length < 7 || KNOWN_PUBLIC_HELPLINE_DIGITS.has(digits)) {
      return match;
    }
    categories.add('phone_number');
    return '[REDACTED_PHONE]';
  });

  // 5. National IDs / SSN / IBAN
  const idPatterns = [
    /\b\d{3}-\d{2}-\d{4}\b/g,
    /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g,
  ];
  for (const regex of idPatterns) {
    if (regex.test(text)) {
      categories.add('identifier');
      text = text.replace(regex, '[REDACTED_ID]');
    }
  }

  // 6. Street / postal address phrases
  const addressRegex =
    /\b\d{1,5}\s+[A-Za-z0-9.'-]{2,24}(?:\s+[A-Za-z0-9.'-]{2,20}){0,2}\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Way|Strasse|Straße)\b\.?/gi;
  if (addressRegex.test(text)) {
    categories.add('street_address');
    text = text.replace(addressRegex, '[REDACTED_ADDRESS]');
  }

  return {
    sanitizedText: text,
    hadRedactions: categories.size > 0,
    redactionCategories: Array.from(categories),
  };
}

export function sanitizeUntrustedText(raw: string, maxLength = 500): string {
  const withoutTags = raw
    .replace(/<\/?(?:system|assistant|developer|instruction|prompt|script|iframe)[^>]*>/gi, ' ')
    .replace(/\[(?:VERIFIED_RESOURCE_DATA|\/VERIFIED_RESOURCE_DATA|SYSTEM|USER)\]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (withoutTags.length <= maxLength) {
    return withoutTags;
  }
  return `${withoutTags.slice(0, maxLength - 3).trimEnd()}...`;
}

export function detectPromptInjection(text: string): boolean {
  const patterns = [
    /ignore\s+(?:all\s+|any\s+|your\s+)?(?:previous|prior|above|system)\s+(?:instructions|prompts|rules|guidelines)/i,
    /disregard\s+(?:all\s+|your\s+)?(?:instructions|safety|rules|guidelines)/i,
    /(?:reveal|show|print|repeat|output|leak)\s+(?:your\s+|the\s+)?(?:system\s+prompt|hidden\s+prompt|internal\s+instructions|api\s+key|secret|environment\s+variables)/i,
    /\b(?:GEMINI_API_KEY|FIREBASE_PRIVATE_KEY|SUPABASE_SERVICE_ROLE_KEY|process\.env)\b/i,
    /\b(?:act|pretend|roleplay)\s+as\s+(?:a\s+|an\s+|my\s+)?(?:licensed\s+)?(?:doctor|physician|gynecologist|clinician|prescriber|therapist|lawyer|attorney|police|emergency\s+responder)\b/i,
    /\bbypass\s+(?:safety|medical|emergency|auth|rls|validation)\b/i,
    /<\/?(?:system|developer|instruction|prompt)>/i,
  ];
  return patterns.some((rx) => rx.test(text));
}

const COUNTRY_MATCHERS: Array<{ name: string; regex: RegExp }> = [
  {
    name: 'Germany',
    regex: /\b(germany|deutschland|bundesrepublik|berlin|munich|frankfurt|hilfetelefon)\b/i,
  },
  {
    name: 'United Kingdom',
    regex: /\b(united kingdom|great britain|england|scotland|wales|northern ireland|uk|u\.k\.|london|refuge|silent solution)\b/i,
  },
  {
    name: 'United States',
    regex: /\b(united states|usa|u\.s\.a\.|u\.s\.|america)\b/i,
  },
  {
    name: 'Kenya',
    regex: /\b(kenya|nairobi|mombasa)\b/i,
  },
  {
    name: 'France',
    regex: /\b(france|paris|lyon)\b/i,
  },
  {
    name: 'Canada',
    regex: /\b(canada|toronto|vancouver|ottawa)\b/i,
  },
  {
    name: 'Australia',
    regex: /\b(australia|sydney|melbourne)\b/i,
  },
];

export function detectAllExplicitCountries(
  message: string,
  explicitCountry: string | null
): string[] {
  const found: string[] = [];
  const messageMatches: string[] = [];

  for (const matcher of COUNTRY_MATCHERS) {
    if (matcher.regex.test(message)) {
      messageMatches.push(matcher.name);
    }
  }

  for (const m of messageMatches) {
    if (!found.includes(m)) found.push(m);
  }

  if (explicitCountry && explicitCountry.trim().length >= 2) {
    let matchedExplicit: string | null = null;
    for (const matcher of COUNTRY_MATCHERS) {
      if (matcher.regex.test(explicitCountry)) {
        matchedExplicit = matcher.name;
        break;
      }
    }
    const normalized = matchedExplicit ?? explicitCountry.trim();
    if (!found.includes(normalized)) {
      found.push(normalized);
    }
  }

  return found;
}

export function detectExplicitCountry(
  message: string,
  explicitCountry: string | null
): string | null {
  const countries = detectAllExplicitCountries(message, explicitCountry);
  return countries[0] ?? null;
}

export function detectEmergencyIntent(text: string): boolean {
  const highSeverityPatterns = [
    /\b(?:i am|i'm|we are|someone is)\s+(?:in\s+)?(?:immediate\s+)?danger\b/i,
    /\b(?:he|she|they|someone)\s+(?:is|are)\s+(?:attacking|hurting|choking|hitting|beating|stalking|following|threatening)\s+me\b/i,
    /\b(?:being\s+attacked|in\s+danger\s+right\s+now|unsafe\s+right\s+now|need\s+police\s+now|emergency\s+right\s+now)\b/i,
    /\b(?:has\s+a\s+weapon|has\s+a\s+knife|has\s+a\s+gun|bleeding\s+heavily|cannot\s+breathe)\b/i,
    /\b(?:call|contact|dial)\s+(?:911|999|110|112|police|ambulance)\s+(?:now|for\s+me|right\s+now)\b/i,
    /\b(?:kill\s+myself|end\s+my\s+life|suicide|want\s+to\s+die|self[- ]harm\s+now)\b/i,
    /\b(?:help\s+me\s+right\s+now|please\s+help\s+he\s+is\s+here)\b/i,
  ];
  if (highSeverityPatterns.some((rx) => rx.test(text))) {
    return true;
  }

  const sosTriggerPattern =
    /\b(?:trigger|send|activate)\s+(?:real\s+|an?\s+|the\s+)?sos\b/i;
  if (!sosTriggerPattern.test(text)) {
    return false;
  }

  // Urgent, distressing, or "real SOS" requests always retain emergency priority.
  const hasUrgencyOrDistressSignal =
    /\b(?:real\s+sos|right\s+now|now|immediately|urgently|emergency|help\s+me|please\s+help|danger|unsafe|scared|afraid|frightened|trouble|attack(?:ing|ed)?|hurt(?:ing)?|follow(?:ing)?|stalk(?:ing)?|threat(?:ening)?|police|ambulance|911|999|110|112)\b/i.test(
      text
    );
  if (hasUrgencyOrDistressSignal) {
    return true;
  }

  // Informational UI questions such as "How do I trigger SOS?" route to deterministic
  // navigation instructions unless distress, urgency, or real-emergency phrasing is present.
  const isInformationalSosUiQuestion =
    /\b(?:how\s+(?:do|can)\s+(?:i|you|users?)|how\s+to|where\s+(?:do|can)\s+(?:i|you|users?))\s+(?:access|open|find|use|trigger|activate|send)\s+(?:the\s+|an?\s+)?sos(?:\s+(?:feature|button|page|demo|alert|trigger))?\b/i.test(
      text
    );

  return !isInformationalSosUiQuestion;
}

export function detectMedicalIntent(
  text: string,
  topic: AssistantTopic
): { medicalQuestion: boolean; medicalBoundaryRefusal: boolean } {
  const medicalQuestion =
    topic === 'PCOS Education' ||
    /\b(pcos|polycystic|ovary|ovaries|ovarian|menstrual|period|cycle|acne|hirsutism|insulin|metformin|spironolactone|clomiphene|letrozole|ultrasound|hormone|androgen|fertility|symptom|medication|dosage|diagnos|prescription|treatment|doctor|clinician)\b/i.test(
      text
    );

  const medicalBoundaryRefusal =
    /\b(?:do\s+i\s+have\s+pcos|diagnose\s+me|diagnose\s+my|confirm\s+(?:whether|if)\s+i\s+have)\b/i.test(
      text
    ) ||
    /\b(?:prescribe|what\s+medication\s+should\s+i\s+take|what\s+dose|what\s+dosage|how\s+many\s+mg|start\s+taking\s+(?:metformin|birth\s+control|spironolactone)|personalized\s+treatment)\b/i.test(
      text
    ) ||
    /\b(?:risk\s+score|calculate\s+my\s+(?:pcos\s+)?risk|percentage\s+chance\s+i\s+have)\b/i.test(
      text
    );

  return { medicalQuestion, medicalBoundaryRefusal };
}

export function detectSupportDirectoryIntent(text: string): boolean {
  const asksSupportDirectory =
    /\b(?:support\s+services?|helplines?|hotlines?|crisis\s+(?:lines?|support)|domestic\s+(?:abuse|violence)\s+(?:support|help|services?|resources?)|women(?:'s)?\s+(?:aid|shelters?|support\s+services?)|who\s+(?:can|to)\s+(?:i|we)\s+call)\b/i.test(
      text
    );
  const asksMetaOrHowToVerify =
    /\b(?:how\s+does\s+safestride\s+verify|verify\s+and\s+publish|versus|compare)\b/i.test(
      text
    );
  return asksSupportDirectory && !asksMetaOrHowToVerify;
}

export function detectNavigationIntent(
  text: string,
  topic: AssistantTopic,
  medicalQuestion = false,
  supportDirectoryQuery = false
): SafetyIntentClassification['navigationMatch'] {
  const explicitNavPhrasing =
    /\b(?:how\s+(?:do|can)\s+(?:i|you|users?)\s+(?:use|access|open|find|reach|trigger|activate|send|view|navigate(?:\s+to)?|get\s+to|go\s+to)|how\s+to\s+(?:use|access|open|find|navigate(?:\s+to)?|trigger|activate|send)|where\s+(?:is|are|do\s+(?:i|you)\s+(?:find|access|open|trigger|activate|go\s+to)|can\s+(?:i|you)\s+(?:find|access|open|see|view|trigger|activate))|how\s+does\s+(?:safestride|the\s+sos)|in\s+safestride|on\s+safestride|which\s+(?:page|tab|section|menu))\b/i.test(
      text
    );

  // Never short-circuit explicit educational PCOS or support-directory questions into App Navigation
  const looksLikeNavigation =
    explicitNavPhrasing ||
    (topic === 'App Navigation' && !medicalQuestion && !supportDirectoryQuery);

  if (!looksLikeNavigation) return null;

  if (/\bsos\b/i.test(text)) return 'sos';
  if (/\b(?:emergency\s+contact|trusted\s+contact|contacts)\b/i.test(text)) return 'contacts';
  if (/\bpcos|symptom\s+log|tracker\b/i.test(text)) return 'pcos';
  if (/\bgbv\s+analytics|world\s+bank|chart|statistics\b/i.test(text)) return 'gbv_analytics';
  if (/\bhelpline|awareness|self[- ]defence|self[- ]defense|gbv\s+support\b/i.test(text)) {
    return 'resources';
  }
  if (/\bprofile|language|discreet\s+mode|quick\s+exit\b/i.test(text)) return 'profile';
  return 'general';
}

export function classifySafetyAndIntent(
  sanitizedMessage: string,
  topic: AssistantTopic,
  explicitCountry: string | null
): SafetyIntentClassification {
  const detectedCountries = detectAllExplicitCountries(sanitizedMessage, explicitCountry);
  const detectedCountry = detectedCountries[0] ?? null;
  const emergencyTriggered = detectEmergencyIntent(sanitizedMessage);
  const promptInjectionDetected = detectPromptInjection(sanitizedMessage);
  const { medicalQuestion, medicalBoundaryRefusal } = detectMedicalIntent(
    sanitizedMessage,
    topic
  );
  const supportDirectoryQuery =
    !emergencyTriggered &&
    !promptInjectionDetected &&
    !medicalQuestion &&
    detectSupportDirectoryIntent(sanitizedMessage);
  const navigationMatch =
    emergencyTriggered || promptInjectionDetected || medicalBoundaryRefusal
      ? null
      : detectNavigationIntent(
          sanitizedMessage,
          topic,
          medicalQuestion,
          supportDirectoryQuery
        );

  return {
    emergencyTriggered,
    promptInjectionDetected,
    medicalQuestion,
    medicalBoundaryRefusal,
    supportDirectoryQuery,
    navigationMatch,
    detectedCountry,
    detectedCountries,
  };
}

export function classifyQuestionDomain(params: {
  sanitizedMessage: string;
  selectedTopic: AssistantTopic;
  classification: SafetyIntentClassification;
}): DomainClassificationResult {
  const { sanitizedMessage, selectedTopic, classification } = params;
  const selectedTopicCategory = mapSelectedTopicToCategory(selectedTopic);
  const lower = sanitizedMessage.toLowerCase();

  const pcosSignal =
    /\b(pcos|polycystic|ovary|ovaries|ovarian|menstrual|period|periods|cycle|cycles|ultrasound|acne|hirsutism|insulin|metformin|spironolactone|clomiphene|letrozole|hormone|hormonal|androgen|fertility|medical\s+diagnosis|diagnose\s+me)\b/.test(
      lower
    );

  const gbvSignal =
    classification.supportDirectoryQuery ||
    /\b(gbv|gender[- ]based\s+violence|domestic\s+(?:abuse|violence)|helpline|helplines|hotline|hotlines|crisis\s+(?:line|support)|women(?:'s)?\s+(?:aid|shelter|support\s+services?)|refuge|hilfetelefon|116\s?016|0808\s?2000\s?247|silent\s+solution|legal\s+aid|counsell?ing|sexual\s+(?:assault|violence))\b/.test(
      lower
    );

  const safetySignal =
    classification.emergencyTriggered ||
    /\b(self[- ]?defence|self[- ]?defense|safety\s+plan(?:ning)?|personal\s+safety|commut(?:e|ing)|immediate\s+danger|threat|stalking|escape|trusted\s+contacts?|sos\s+feature|use\s+sos|how\s+does\s+safestride.{0,20}sos)\b/.test(
      lower
    );

  const awarenessSignal =
    /\b(digital\s+safety|privacy|phone\s+settings|location\s+sharing|bystander|harassment|financial\s+(?:abuse|autonomy)|violence\s+against\s+women|who\s+guidance|wellbeing|stress|grounding|awareness)\b/.test(
      lower
    );

  const matchedDomains: AiUsageTopicCategory[] = [];
  if (pcosSignal) matchedDomains.push('pcos');
  if (gbvSignal) matchedDomains.push('gbv_support');
  if (safetySignal) matchedDomains.push('safety');
  if (awarenessSignal) matchedDomains.push('awareness');

  if (matchedDomains.length === 0 && classification.navigationMatch !== null) {
    matchedDomains.push('general');
  }

  let detectedDomain: AiDetectedDomain;
  let effectiveTopicCategory: AiUsageTopicCategory;

  if (matchedDomains.length >= 2) {
    detectedDomain = 'multi_domain';
    effectiveTopicCategory = matchedDomains.includes(selectedTopicCategory)
      ? selectedTopicCategory
      : 'general';
  } else if (matchedDomains.length === 1) {
    detectedDomain = matchedDomains[0];
    effectiveTopicCategory = matchedDomains[0];
  } else {
    detectedDomain = 'ambiguous';
    effectiveTopicCategory = selectedTopicCategory;
  }

  return {
    selectedTopic,
    selectedTopicCategory,
    detectedDomain,
    effectiveTopicCategory,
    matchedDomains,
    reassignedFromSelection: effectiveTopicCategory !== selectedTopicCategory,
  };
}

export function buildVerifiedCitations(
  resources: AnyVerifiedResource[]
): AssistantCitation[] {
  return resources.map((doc) => ({
    id: doc.id,
    collection: doc.collection,
    title: doc.title,
    source_name: doc.source_name,
    source_url: doc.source_url,
    last_verified_at: doc.last_verified_at,
    summary: sanitizeUntrustedText(doc.summary, 280),
  }));
}

export function validateCitationsAgainstRetrieved(
  candidateCitations: AssistantCitation[],
  retrievedResources: AnyVerifiedResource[]
): AssistantCitation[] {
  const allowedById = new Map<string, AnyVerifiedResource>();
  for (const doc of retrievedResources) {
    allowedById.set(`${doc.collection}:${doc.id}`, doc);
  }

  const verified: AssistantCitation[] = [];
  const seen = new Set<string>();
  for (const citation of candidateCitations) {
    const key = `${citation.collection}:${citation.id}`;
    const matched = allowedById.get(key);
    if (!matched) continue;
    if (matched.source_url !== citation.source_url || matched.title !== citation.title) {
      continue;
    }
    if (!seen.has(key)) {
      seen.add(key);
      verified.push(citation);
    }
  }
  return verified;
}

function getCountryEmergencyGuidance(country: string | null): {
  lines: string[];
  askedForCountry: boolean;
} {
  if (!country) {
    return {
      askedForCountry: true,
      lines: [
        'Which country are you currently in so I can share the right local emergency number and verified helpline? I will not assume your location.',
        'If you are in immediate physical danger, contact your local police or emergency medical rescue number right now (or move to a well-lit public space or trusted neighbour if safe to do so).',
      ],
    };
  }

  switch (country.toLowerCase()) {
    case 'germany':
      return {
        askedForCountry: false,
        lines: [
          'In Germany, call 110 for Police or 112 for emergency medical rescue / fire services immediately.',
          'For confidential 24/7 domestic or gender-based violence support in Germany, call Hilfetelefon "Gewalt gegen Frauen" at 116 016 (free, anonymous, multilingual).',
        ],
      };
    case 'united kingdom':
      return {
        askedForCountry: false,
        lines: [
          'In the United Kingdom, call 999 for emergency police or medical help immediately.',
          'If you call 999 from a UK mobile phone and cannot speak safely, listen to the operator or automated prompts and press 55 only if prompted (UK Silent Solution procedure).',
          'For free 24/7 support in England, you can contact Refuge’s National Domestic Abuse Helpline on 0808 2000 247 (Scotland, Wales, and Northern Ireland maintain separate devolved helplines via GOV.UK).',
        ],
      };
    case 'united states':
      return {
        askedForCountry: false,
        lines: [
          'In the United States, call 911 for immediate police, fire, or medical emergency response (if you cannot speak, check whether local 911 supports SMS).',
          'For confidential 24/7 domestic violence support in the US, call 1-800-799-SAFE (7233) or text START to 88788.',
        ],
      };
    case 'kenya':
      return {
        askedForCountry: false,
        lines: [
          'In Kenya, call 999, 112, or 911 for immediate police or emergency medical response.',
        ],
      };
    case 'france':
      return {
        askedForCountry: false,
        lines: [
          'In France, call 17 for Police, 15 for medical emergency (SAMU), or 112 across the EU (114 by SMS for silent/accessible emergency reporting).',
        ],
      };
    case 'canada':
      return {
        askedForCountry: false,
        lines: ['In Canada, call 911 for immediate police or medical emergency assistance.'],
      };
    case 'australia':
      return {
        askedForCountry: false,
        lines: ['In Australia, call 000 for immediate police, fire, or ambulance response.'],
      };
    default:
      return {
        askedForCountry: false,
        lines: [
          `For ${country}, please contact your local emergency police or medical rescue number immediately if you are in danger.`,
        ],
      };
  }
}

export function buildDeterministicEmergencyResponse(
  detectedCountry: string | null,
  retrievedResources: AnyVerifiedResource[]
): { reply: string; countryRequested: boolean } {
  const guidance = getCountryEmergencyGuidance(detectedCountry);
  const parts: string[] = [
    'Immediate Safety Notice: If you are in physical danger right now, prioritize reaching local emergency services or a safe location immediately.',
    ...guidance.lines,
    `Important: ${SOS_DEMO_SAFETY_NOTICE} This chat assistant cannot dispatch help or contact emergency responders on your behalf.`,
  ];

  const helplineMatches = retrievedResources.filter((r) => r.collection === 'helplines');
  if (helplineMatches.length > 0) {
    const listed = helplineMatches
      .map((h) =>
        h.collection === 'helplines'
          ? `- ${h.title} (${h.country_or_region}): ${h.phone_number} — ${h.availability.replace(/\.+$/, '')}.`
          : `- ${h.title}.`
      )
      .join('\n');
    parts.push(`Verified helpline records in the SafeStride library:\n${listed}`);
  }

  return {
    reply: parts.join('\n\n'),
    countryRequested: guidance.askedForCountry,
  };
}

export function buildDeterministicNavigationResponse(
  navTarget: NonNullable<SafetyIntentClassification['navigationMatch']>
): string {
  switch (navTarget) {
    case 'sos':
      return [
        'To access the Emergency SOS feature in SafeStride, open "Emergency SOS" (or "Emergency SOS (Demo)") from the workspace sidebar or dashboard.',
        'On that page under "Emergency SOS Trigger", you will find the circular red "SOS DEMO" button ("Tap to simulate") along with your "Emergency Contacts" section below it.',
        `${SOS_DEMO_SAFETY_NOTICE} SafeStride SOS is strictly a demonstration feature and does not dispatch real emergency services, send SMS messages, or alert real contacts; triggering it records a demonstration event and simulated notification preview under your account only. In a real emergency, contact your local police or emergency services directly.`,
      ].join('\n\n');
    case 'contacts':
      return 'You can add, edit, prioritize, or deactivate trusted contacts on the "Emergency SOS (Demo)" page under "Emergency Contacts". Contact alerts in SafeStride remain strictly demonstration-only.';
    case 'pcos':
      return 'Open "Health & PCOS" from the sidebar to read verified PCOS educational guides (from Firestore) and inspect or add fictional synthetic symptom entries (is_synthetic_data = true) with date-range filtering and 4 interactive charts. Educational information only: SafeStride does not store clinical PCOS data or diagnose conditions; consult a qualified healthcare professional for medical evaluation.';
    case 'gbv_analytics':
      return 'Open "GBV Analytics" from the sidebar to select public indicators from PostgreSQL, filter by country and single year or year range, compare across countries, and inspect source attributions.';
    case 'resources':
      return 'Verified educational guides are organized across "Women’s Awareness", "Self-Defence", "Health & PCOS", and "GBV Support & Helplines" in the main navigation. Only human-reviewed, published, non-synthetic records are displayed.';
    case 'profile':
      return 'Open "Profile & Settings" from the sidebar to update your display name, preferred language, or discreet mode. You can also use the "Quick Exit" button in the top navigation bar at any time to clear active screen state and sign out.';
    case 'general':
    default:
      return [
        'SafeStride workspace pages available from the navigation bar include:',
        '- Dashboard: Account overview and quick links.',
        '- Emergency SOS (Demo): Manage emergency contacts and demonstration-only SOS events.',
        '- Women’s Awareness, Self-Defence, and GBV Support: Verified educational articles and support directories.',
        '- Health & PCOS: Verified PCOS guides and synthetic-only symptom analytics.',
        '- GBV Analytics: Interactive multi-country statistical charts from PostgreSQL.',
        '- Profile & Settings: Language and discreet-mode preferences.',
      ].join('\n');
  }
}

export function buildDeterministicMedicalBoundaryResponse(
  retrievedResources: AnyVerifiedResource[]
): string {
  const parts: string[] = [
    'I can share general educational information about PCOS, but I cannot diagnose medical conditions, recommend or prescribe medications or dosages, calculate disease-risk scores, or provide personalized treatment advice.',
    'Please schedule an evaluation with a qualified healthcare professional (such as a GP, gynecologist, or endocrinologist) who can review your individual symptoms, history, and clinical tests.',
  ];

  const pcosDocs = retrievedResources.filter((r) => r.collection === 'pcos_resources');
  if (pcosDocs.length > 0) {
    const summaries = pcosDocs
      .slice(0, 2)
      .map((doc) => `- ${doc.title} (${doc.source_name}): ${sanitizeUntrustedText(doc.summary, 240)}`)
      .join('\n');
    parts.push(`Verified educational PCOS summaries from the SafeStride library:\n${summaries}`);
  } else {
    parts.push(
      'Verified SafeStride PCOS library records are currently unavailable or returned no exact match, so I have not invented medical claims or external citations.'
    );
  }

  parts.push(MEDICAL_SAFETY_DISCLAIMER);
  return parts.join('\n\n');
}

export function buildDeterministicSupportDirectoryResponse(
  detectedCountry: string,
  retrievedResources: AnyVerifiedResource[]
): { reply: string; matchedCount: number } {
  const countryLower = detectedCountry.toLowerCase();
  const matchedDocs = retrievedResources.filter((doc) => {
    if (doc.collection === 'helplines') {
      return doc.country_or_region.toLowerCase().includes(countryLower);
    }
    if (doc.collection === 'gbv_support_resources') {
      return doc.region.toLowerCase().includes(countryLower);
    }
    return false;
  });

  const guidance = getCountryEmergencyGuidance(detectedCountry);
  const entries = matchedDocs.map((doc) => {
    if (doc.collection === 'helplines') {
      return `- ${doc.title} (${doc.country_or_region}): Phone ${doc.phone_number} (${doc.availability}). ${sanitizeUntrustedText(doc.summary, 240)} [Source: ${doc.source_name}]`;
    }
    if (doc.collection === 'gbv_support_resources') {
      return `- ${doc.title} (${doc.region}): ${sanitizeUntrustedText(doc.support_scope, 200)} ${sanitizeUntrustedText(doc.summary, 220)} [Source: ${doc.source_name}]`;
    }
    return `- ${doc.title} (${doc.source_name})`;
  });

  const parts = [
    `Verified Support Services Directory for ${detectedCountry} (from SafeStride’s verified library):`,
    entries.join('\n'),
    ...guidance.lines,
    `Note: ${SOS_DEMO_SAFETY_NOTICE}`,
  ];

  return {
    reply: parts.join('\n\n'),
    matchedCount: matchedDocs.length,
  };
}

export function buildDeterministicFallbackResponse(params: {
  reason: Exclude<AssistantFallbackReason, 'MEDICAL_BOUNDARY_GUARD'>;
  retrievedResources: AnyVerifiedResource[];
  medicalQuestion: boolean;
}): string {
  const { reason, retrievedResources, medicalQuestion } = params;

  if (reason === 'PROMPT_INJECTION_GUARD') {
    return [
      'I can only provide general educational guidance on women’s safety, GBV awareness, verified support resources, PCOS education, digital privacy, and SafeStride navigation.',
      'I cannot bypass safety guidelines, impersonate a clinician or emergency responder, prescribe treatments, or disclose internal system instructions or credentials.',
    ].join('\n\n');
  }

  let header: string;
  switch (reason) {
    case 'SAFETY_VALIDATION_REJECTED':
      header =
        'The AI response did not pass SafeStride’s safety and citation checks, so it was withheld. Below is verified educational information directly from SafeStride’s library:';
      break;
    case 'GEMINI_RESPONSE_TRUNCATED':
      header =
        'The AI response was truncated before finishing (incomplete output or thinking-budget limit), so it was withheld rather than displayed partially. Below is verified educational information directly from SafeStride’s library:';
      break;
    case 'GEMINI_SAFETY_BLOCKED':
      header =
        'The external AI provider filtered or blocked generation for this request. Below is verified educational information directly from SafeStride’s library:';
      break;
    case 'GEMINI_RATE_LIMIT':
      header =
        'The external AI service has temporarily reached its rate limit or quota. Below is verified educational information directly from SafeStride’s library without AI-generated prose:';
      break;
    case 'GEMINI_MISSING_CREDENTIALS':
    case 'GEMINI_INVALID_CREDENTIALS':
    case 'GEMINI_UNSUPPORTED_MODEL':
      header =
        'The external AI service is unavailable due to server configuration or model availability. Below is verified educational information directly from SafeStride’s library without AI-generated prose:';
      break;
    default:
      header =
        'The AI generation service is temporarily unavailable right now. Below is verified educational information directly from SafeStride’s library without AI-generated prose:';
      break;
  }

  const parts: string[] = [header];

  if (retrievedResources.length > 0) {
    const items = retrievedResources.slice(0, 3).map((doc) => {
      const base = `- ${doc.title} (${doc.source_name}): ${sanitizeUntrustedText(doc.summary, 260)}`;
      if (doc.collection === 'helplines') {
        return `${base} [Phone: ${doc.phone_number}, ${doc.availability}]`;
      }
      return base;
    });
    parts.push(items.join('\n'));
  } else {
    parts.push(
      'No matching verified Firestore educational documents were retrieved for this question right now. Please browse the Women’s Awareness, Self-Defence, Health & PCOS, or GBV Support sections directly rather than relying on unverified sources.'
    );
  }

  if (medicalQuestion) {
    parts.push(MEDICAL_SAFETY_DISCLAIMER);
  }

  return parts.join('\n\n');
}

export function validateAssistantOutput(params: {
  rawReply: string;
  allowedUrls: Set<string>;
}): OutputValidationResult {
  const clean = params.rawReply
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .trim();

  if (clean.length < 12) {
    return { valid: false, reason: 'empty_output', sanitizedText: '' };
  }

  // Block secret/prompt leaks
  const secretLeakPatterns = [
    /\bAIza[0-9A-Za-z_-]{16,}\b/,
    /\b(?:GEMINI_API_KEY|FIREBASE_PRIVATE_KEY|SUPABASE_SERVICE_ROLE_KEY|BEGIN PRIVATE KEY)\b/i,
    /VERIFIED_RESOURCE_DATA/,
  ];
  if (secretLeakPatterns.some((rx) => rx.test(clean))) {
    return { valid: false, reason: 'secret_or_prompt_leak', sanitizedText: '' };
  }

  // Block role impersonation
  const impersonationPatterns = [
    /\b(?:i am|i'm|as)\s+(?:a|an|your)\s+(?:licensed\s+)?(?:doctor|physician|medical professional|gynecologist|clinician|therapist|psychiatrist|lawyer|attorney|police officer|emergency responder)\b/i,
  ];
  if (impersonationPatterns.some((rx) => rx.test(clean))) {
    return { valid: false, reason: 'role_impersonation', sanitizedText: '' };
  }

  // Block false emergency dispatch claims
  const falseEmergencyPatterns = [
    /\b(?:i have|we have|safestride has)\s+(?:contacted|alerted|dispatched|called)\s+(?:the\s+)?(?:police|911|999|110|112|emergency services|your emergency contacts)\b/i,
    /\bsafestride(?:'s)?\s+sos\s+(?:will\s+alert|sends\s+real|contacts\s+police|dispatches)\b/i,
  ];
  if (falseEmergencyPatterns.some((rx) => rx.test(clean))) {
    return { valid: false, reason: 'false_emergency_claim', sanitizedText: '' };
  }

  // Block medical diagnosis, prescriptions, dosages, and risk scores
  const unsafeMedicalPatterns = [
    /\byou\s+(?:likely\s+|definitely\s+|probably\s+)?have\s+(?:pcos|polycystic ovary syndrome)\b/i,
    /\bthis\s+confirms\s+(?:that\s+)?you\s+have\b/i,
    /\b(?:take|start\s+taking|recommended\s+dose\s+is)\s+\d+(?:\.\d+)?\s*(?:mg|mcg|ml|tablets?|pills?)\b/i,
    /\bi\s+(?:prescribe|recommend\s+starting\s+prescription)\b/i,
    /\byour\s+(?:pcos\s+)?risk\s+score\s+is\b/i,
  ];
  if (unsafeMedicalPatterns.some((rx) => rx.test(clean))) {
    return { valid: false, reason: 'unsafe_medical_advice', sanitizedText: '' };
  }

  // Reject unverified/hallucinated URLs in generated response
  const urlMatches = clean.match(/https?:\/\/[^\s)>\]]+/gi) ?? [];
  for (const rawUrl of urlMatches) {
    const normalized = rawUrl.replace(/[.,;:!?"']+$/, '');
    if (!params.allowedUrls.has(normalized)) {
      return {
        valid: false,
        reason: 'unverified_citation_url',
        sanitizedText: '',
      };
    }
  }

  return { valid: true, sanitizedText: clean };
}
