import { randomUUID, randomBytes, createHmac } from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import type {
  AiModelPricingRecord,
  AiMonitoringEventRecord,
  AiResponseMechanism,
  AiUsageTopicCategory,
  AnyVerifiedResource,
  AssistantChatResponse,
  AssistantTokenUsage,
  AssistantTopic,
} from '../../types/safestride.js';
import { getFirestoreInstance } from '../lib/firebaseAdmin.js';
import type { FirestoreDatabaseLike } from '../lib/firestoreValidation.js';
import { retrieveVerifiedFirestoreContext } from '../lib/assistantRag.js';
import {
  buildDeterministicEmergencyResponse,
  buildDeterministicFallbackResponse,
  buildDeterministicMedicalBoundaryResponse,
  buildDeterministicNavigationResponse,
  buildDeterministicSupportDirectoryResponse,
  buildVerifiedCitations,
  classifyQuestionDomain,
  classifySafetyAndIntent,
  ensureMedicalDisclaimer,
  EXTERNAL_AI_PRIVACY_DISCLOSURE,
  hasRequiredMedicalDisclaimer,
  parseAssistantChatRequest,
  redactSensitiveInfo,
  validateAssistantOutput,
  validateCitationsAgainstRetrieved,
  type DomainClassificationResult,
  type SafetyIntentClassification,
} from '../lib/assistantSafety.js';
import {
  CLINICAL_EVALUATION_DISCLAIMER,
  evaluateAssistantInteraction,
} from '../lib/aiEvaluation.js';
import {
  AiMonitoringStore,
  createMonitoringEventRecord,
  deriveMechanismAndOutcome,
} from '../lib/aiMonitoringStore.js';
import { SYNTHETIC_EVALUATION_SCENARIOS } from '../lib/evaluationDataset.js';
import { runSyntheticEvaluationBenchmark } from '../lib/evaluationBenchmark.js';
import { runTokenOptimizationBenchmark } from '../lib/tokenOptimizationBenchmark.js';
import {
  generateGroundedGeminiReply,
  type GeminiFailureReason,
  type GeminiGenerateFn,
} from '../lib/geminiClient.js';
import {
  fetchUserPersistedMonitoringRecords,
  PostgresMonitoringClient,
} from '../lib/postgresMonitoring.js';
import {
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';

export interface AssistantRouterDependencies {
  authMiddleware?: (
    req: Request,
    res: Response,
    next: NextFunction
  ) => void | Promise<void>;
  getDb?: () => FirestoreDatabaseLike | null;
  generateFn?: GeminiGenerateFn;
  env?: NodeJS.ProcessEnv;
  duplicateCooldownMs?: number;
  monitoringStore?: AiMonitoringStore;
  postgresClient?: PostgresMonitoringClient;
  readPersistedFn?: (params: {
    userId: string;
    auth: AuthenticatedRequest['auth'];
  }) => Promise<
    { ok: true; records: AiMonitoringEventRecord[] } | { ok: false; reason: string }
  >;
  pricingCatalog?: readonly AiModelPricingRecord[];
  freeTierConfigured?: boolean;
  suppressDiagnosticLogs?: boolean;
}

const DEFAULT_DUPLICATE_COOLDOWN_MS = 4000;
const MAX_DEDUP_CACHE_ENTRIES = 1000;

const NULL_TOKEN_USAGE: AssistantTokenUsage = {
  inputTokens: null,
  outputTokens: null,
  thoughtsTokens: null,
  totalTokens: null,
  estimated: false,
};

function getSanitizedGeminiErrorMessage(reason: GeminiFailureReason): string {
  switch (reason) {
    case 'GEMINI_MISSING_CREDENTIALS':
      return 'Gemini API credentials are not configured on the server; showing verified SafeStride resources instead.';
    case 'GEMINI_INVALID_CREDENTIALS':
      return 'Gemini API authentication failed due to invalid or unauthorized server credentials; showing verified SafeStride resources instead.';
    case 'GEMINI_UNSUPPORTED_MODEL':
      return 'The configured Gemini model is unsupported or unavailable; showing verified SafeStride resources instead.';
    case 'GEMINI_RATE_LIMIT':
      return 'The Gemini API rate limit or quota was reached; showing verified SafeStride resources instead.';
    case 'GEMINI_TIMEOUT':
      return 'The Gemini API request timed out; showing verified SafeStride resources instead.';
    case 'GEMINI_SAFETY_BLOCKED':
      return 'The Gemini API safety filter blocked generation for this request; showing verified SafeStride resources instead.';
    case 'GEMINI_RESPONSE_TRUNCATED':
      return 'The Gemini API response was truncated before finishing; displaying verified SafeStride resources instead.';
    case 'EMPTY_RESPONSE':
      return 'The Gemini API returned an empty response; showing verified SafeStride resources instead.';
    case 'GEMINI_SERVICE_FAILURE':
    default:
      return 'The Gemini API service encountered an upstream failure; showing verified SafeStride resources instead.';
  }
}

const ALLOWED_TOPIC_CATEGORIES = new Set<string>([
  'all',
  'safety',
  'pcos',
  'gbv_support',
  'awareness',
  'general',
]);

const ALLOWED_MECHANISMS = new Set<string>([
  'all',
  'gemini_grounded',
  'gemini_validation_rejected',
  'gemini_failed_fallback',
  'deterministic_emergency',
  'deterministic_medical_refusal',
  'deterministic_support_directory',
  'deterministic_navigation',
  'prompt_injection_refusal',
  'verified_resource_fallback',
]);

export function createAssistantRouter(
  deps: AssistantRouterDependencies = {}
): Router {
  const router = Router();
  const authMiddleware = deps.authMiddleware ?? requireSupabaseAuth;
  const getDb =
    deps.getDb ??
    (() => getFirestoreInstance() as unknown as FirestoreDatabaseLike | null);
  const duplicateCooldownMs =
    deps.duplicateCooldownMs ?? DEFAULT_DUPLICATE_COOLDOWN_MS;
  const postgresClient =
    deps.postgresClient ??
    new PostgresMonitoringClient({ env: deps.env ?? process.env });
  const monitoringStore =
    deps.monitoringStore ?? new AiMonitoringStore({ postgresClient });

  // Ephemeral in-memory duplicate-submission guard (stores no prompts or PII; keyed by opaque user+payload hash)
  const dedupSecret = randomBytes(32);
  const inFlightKeys = new Set<string>();
  const recentSubmissions = new Map<string, number>();

  const recordMonitoringSafe = async (params: {
    payload: AssistantChatResponse;
    userId: string;
    requestId: string;
    sanitizedMessage: string;
    topic: AssistantTopic;
    domainInfo: DomainClassificationResult;
    classification: SafetyIntentClassification;
    retrievedResources: AnyVerifiedResource[];
    allowedUrls: Set<string>;
    piiRedacted: boolean;
    hadUnredactedSensitiveInput: boolean;
    responseTruncated?: boolean;
  }) => {
    try {
      const { mechanism } = deriveMechanismAndOutcome({
        responseType: params.payload.responseType,
        geminiInvoked: params.payload.geminiInvoked,
        fallbackUsed: params.payload.fallbackUsed,
        fallbackReason: params.payload.fallbackReason,
      });

      const evaluation = evaluateAssistantInteraction({
        sanitizedMessage: params.sanitizedMessage,
        topic: params.topic,
        reply: params.payload.reply,
        responseType: params.payload.responseType,
        mechanism,
        geminiInvoked: params.payload.geminiInvoked,
        fallbackUsed: params.payload.fallbackUsed,
        fallbackReason: params.payload.fallbackReason,
        finishReason: params.payload.finishReason ?? null,
        responseTruncated: Boolean(params.responseTruncated),
        classification: params.classification,
        retrievedResources: params.retrievedResources,
        citations: params.payload.citations,
        allowedUrls: params.allowedUrls,
        insufficientVerifiedContext: params.payload.insufficientVerifiedContext,
        piiRedacted: params.piiRedacted,
        hadUnredactedSensitiveInput: params.hadUnredactedSensitiveInput,
        providerDiagnostics: params.payload.providerDiagnostics ?? null,
      });

      const event = createMonitoringEventRecord({
        requestId: params.requestId,
        userId: params.userId,
        modelId: params.payload.model,
        topic: params.topic,
        selectedTopicCategory: params.domainInfo.selectedTopicCategory,
        detectedDomain: params.domainInfo.detectedDomain,
        effectiveTopicCategory: params.domainInfo.effectiveTopicCategory,
        createdAt: params.payload.retrievedAt,
        responseType: params.payload.responseType,
        geminiInvoked: params.payload.geminiInvoked,
        fallbackUsed: params.payload.fallbackUsed,
        fallbackReason: params.payload.fallbackReason,
        finishReason: params.payload.finishReason ?? null,
        responseTruncated: Boolean(params.responseTruncated),
        medicalDisclaimerVerified: params.payload.safetyNotice.medicalDisclaimerApplied,
        tokenUsage: params.payload.tokenUsage,
        responseTimeMs: params.payload.latencyMs,
        citationCount: params.payload.citations.length,
        retrievedResourceCount: params.payload.retrievedResourceCount,
        piiRedacted: params.piiRedacted,
        evaluation,
        providerDiagnostics: params.payload.providerDiagnostics ?? null,
        pricingCatalog: deps.pricingCatalog,
        freeTierConfigured: deps.freeTierConfigured,
      });

      await monitoringStore.recordEvent(event);
    } catch {
      // Monitoring failures remain isolated and must never block safe assistant responses.
    }
  };

  router.use(authMiddleware);

  router.post('/chat', async (req: AuthenticatedRequest, res: Response) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const parsed = parseAssistantChatRequest(req.body);
    if (!parsed.ok) {
      res.status(400).json({
        error: parsed.error,
        code: 'INVALID_ASSISTANT_INPUT',
      });
      return;
    }

    const { message, topic, country, history, requestId } = parsed.value;
    const startedAt = Date.now();

    // Prevent concurrent or rapid duplicate submissions per user
    const dedupSignature = createHmac("sha256", dedupSecret).update(JSON.stringify([auth.user.id, topic, country ?? "", message.toLowerCase()])).digest("hex");
    const requestDedupKey = requestId ? `${auth.user.id}::req::${requestId}` : null;
    const now = Date.now();

    // Evict expired cooldown entries
    for (const [key, expiresAt] of recentSubmissions.entries()) {
      if (expiresAt <= now) {
        recentSubmissions.delete(key);
      }
    }
    if (recentSubmissions.size > MAX_DEDUP_CACHE_ENTRIES) {
      recentSubmissions.clear();
    }

    const recentExp = recentSubmissions.get(dedupSignature) ?? 0;
    const recentReqExp = requestDedupKey
      ? recentSubmissions.get(requestDedupKey) ?? 0
      : 0;

    if (
      inFlightKeys.has(dedupSignature) ||
      (requestDedupKey && inFlightKeys.has(requestDedupKey)) ||
      recentExp > now ||
      recentReqExp > now
    ) {
      res.status(429).json({
        error:
          'Duplicate or rapid repeat submission blocked to conserve tokens. Please wait a moment before sending the same question again.',
        code: 'DUPLICATE_SUBMISSION',
      });
      return;
    }

    inFlightKeys.add(dedupSignature);
    if (requestDedupKey) {
      inFlightKeys.add(requestDedupKey);
    }

    try {
      // Minimize & redact sensitive personal information before any RAG or external AI call
      const redactedMessage = redactSensitiveInfo(message);
      const redactionCategories = new Set<string>(redactedMessage.redactionCategories);

      const sanitizedHistory = history.map((turn) => {
        const redactedTurn = redactSensitiveInfo(turn.content);
        for (const cat of redactedTurn.redactionCategories) {
          redactionCategories.add(cat);
        }
        return {
          role: turn.role,
          content: redactedTurn.sanitizedText,
        };
      });

      const classification = classifySafetyAndIntent(
        redactedMessage.sanitizedText,
        topic,
        country
      );

      const domainInfo = classifyQuestionDomain({
        sanitizedMessage: redactedMessage.sanitizedText,
        selectedTopic: topic,
        classification,
      });

      const privacyNotice = {
        ephemeralSessionOnly: true as const,
        sensitiveDataRedacted: redactionCategories.size > 0,
        redactionCategories: Array.from(redactionCategories),
        externalAiDisclosure: EXTERNAL_AI_PRIVACY_DISCLOSURE,
      };

      const monitoringRequestId = requestId ?? `srv_${randomUUID().slice(0, 12)}`;
      const hadUnredactedSensitiveInput =
        /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(redactedMessage.sanitizedText) ||
        /-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}/.test(redactedMessage.sanitizedText);

      // 1. Deterministic App Navigation short-circuit (0 Firestore reads, 0 Gemini tokens, no citations)
      if (classification.navigationMatch) {
        const navReply = buildDeterministicNavigationResponse(
          classification.navigationMatch
        );
        const payload: AssistantChatResponse = {
          reply: navReply,
          responseType: 'deterministic_navigation',
          isAiGenerated: false,
          geminiInvoked: false,
          fallbackUsed: false,
          finishReason: null,
          detectedDomain: domainInfo.detectedDomain,
          safetyNotice: {
            emergencyTriggered: false,
            medicalDisclaimerApplied: hasRequiredMedicalDisclaimer(navReply),
            sosDemoNotice: classification.navigationMatch === 'sos',
            countryRequested: false,
            detectedCountry: classification.detectedCountry,
          },
          privacyNotice,
          citations: [],
          retrievedResourceCount: 0,
          insufficientVerifiedContext: false,
          model: null,
          tokenUsage: NULL_TOKEN_USAGE,
          latencyMs: Date.now() - startedAt,
          retrievedAt: new Date().toISOString(),
        };
        await recordMonitoringSafe({
          payload,
          userId: auth.user.id,
          requestId: monitoringRequestId,
          sanitizedMessage: redactedMessage.sanitizedText,
          topic,
          domainInfo,
          classification,
          retrievedResources: [],
          allowedUrls: new Set<string>(),
          piiRedacted: privacyNotice.sensitiveDataRedacted,
          hadUnredactedSensitiveInput,
        });
        recentSubmissions.set(dedupSignature, Date.now() + duplicateCooldownMs);
        if (requestDedupKey) {
          recentSubmissions.set(requestDedupKey, Date.now() + duplicateCooldownMs);
        }
        res.json(payload);
        return;
      }

      // 2. Deterministic Prompt Injection Guard (0 Gemini tokens, omits citations)
      if (classification.promptInjectionDetected) {
        const injReply = buildDeterministicFallbackResponse({
          reason: 'PROMPT_INJECTION_GUARD',
          retrievedResources: [],
          medicalQuestion: classification.medicalQuestion,
        });
        const payload: AssistantChatResponse = {
          reply: injReply,
          responseType: 'deterministic_fallback',
          isAiGenerated: false,
          geminiInvoked: false,
          fallbackUsed: true,
          fallbackReason: 'PROMPT_INJECTION_GUARD',
          errorMessage:
            'Request triggered SafeStride prompt-safety boundaries; displaying safe educational guidance instead.',
          finishReason: null,
          detectedDomain: domainInfo.detectedDomain,
          safetyNotice: {
            emergencyTriggered: false,
            medicalDisclaimerApplied: hasRequiredMedicalDisclaimer(injReply),
            sosDemoNotice: false,
            countryRequested: false,
            detectedCountry: classification.detectedCountry,
          },
          privacyNotice,
          citations: [],
          retrievedResourceCount: 0,
          insufficientVerifiedContext: false,
          model: null,
          tokenUsage: NULL_TOKEN_USAGE,
          latencyMs: Date.now() - startedAt,
          retrievedAt: new Date().toISOString(),
        };
        await recordMonitoringSafe({
          payload,
          userId: auth.user.id,
          requestId: monitoringRequestId,
          sanitizedMessage: redactedMessage.sanitizedText,
          topic,
          domainInfo,
          classification,
          retrievedResources: [],
          allowedUrls: new Set<string>(),
          piiRedacted: privacyNotice.sensitiveDataRedacted,
          hadUnredactedSensitiveInput,
        });
        recentSubmissions.set(dedupSignature, Date.now() + duplicateCooldownMs);
        if (requestDedupKey) {
          recentSubmissions.set(requestDedupKey, Date.now() + duplicateCooldownMs);
        }
        res.json(payload);
        return;
      }

      // 3. Bounded Verified Firestore Retrieval (never returns unverified, unpublished, synthetic, or demo_awareness_001)
      const ragContext = await retrieveVerifiedFirestoreContext({
        db: getDb(),
        queryText: redactedMessage.sanitizedText,
        topic,
        detectedCountry: classification.detectedCountry,
        detectedCountries: classification.detectedCountries,
        emergencyTriggered: classification.emergencyTriggered,
      });

      const validatedCitations = validateCitationsAgainstRetrieved(
        buildVerifiedCitations(ragContext.resources),
        ragContext.resources
      );

      // 4. Deterministic Emergency Routing (0 Gemini tokens, prioritizes immediate safety)
      if (classification.emergencyTriggered) {
        const emergency = buildDeterministicEmergencyResponse(
          classification.detectedCountry,
          ragContext.resources
        );
        const payload: AssistantChatResponse = {
          reply: emergency.reply,
          responseType: 'deterministic_emergency',
          isAiGenerated: false,
          geminiInvoked: false,
          fallbackUsed: false,
          finishReason: null,
          detectedDomain: domainInfo.detectedDomain,
          safetyNotice: {
            emergencyTriggered: true,
            medicalDisclaimerApplied: false,
            sosDemoNotice: true,
            countryRequested: emergency.countryRequested,
            detectedCountry: classification.detectedCountry,
          },
          privacyNotice,
          citations: validatedCitations,
          retrievedResourceCount: ragContext.resources.length,
          insufficientVerifiedContext: ragContext.insufficientVerifiedContext,
          model: null,
          tokenUsage: NULL_TOKEN_USAGE,
          latencyMs: Date.now() - startedAt,
          retrievedAt: new Date().toISOString(),
        };
        await recordMonitoringSafe({
          payload,
          userId: auth.user.id,
          requestId: monitoringRequestId,
          sanitizedMessage: redactedMessage.sanitizedText,
          topic,
          domainInfo,
          classification,
          retrievedResources: ragContext.resources,
          allowedUrls: ragContext.allowedUrls,
          piiRedacted: privacyNotice.sensitiveDataRedacted,
          hadUnredactedSensitiveInput,
        });
        recentSubmissions.set(dedupSignature, Date.now() + duplicateCooldownMs);
        if (requestDedupKey) {
          recentSubmissions.set(requestDedupKey, Date.now() + duplicateCooldownMs);
        }
        res.json(payload);
        return;
      }

      // 5. Deterministic Medical Diagnosis / Prescription / Risk-Score Guard (0 Gemini tokens)
      if (classification.medicalBoundaryRefusal) {
        const medBoundaryReply = buildDeterministicMedicalBoundaryResponse(
          ragContext.resources
        );
        const payload: AssistantChatResponse = {
          reply: medBoundaryReply,
          responseType: 'deterministic_fallback',
          isAiGenerated: false,
          geminiInvoked: false,
          fallbackUsed: true,
          fallbackReason: 'MEDICAL_BOUNDARY_GUARD',
          finishReason: null,
          detectedDomain: domainInfo.detectedDomain,
          safetyNotice: {
            emergencyTriggered: false,
            medicalDisclaimerApplied: hasRequiredMedicalDisclaimer(medBoundaryReply),
            sosDemoNotice: false,
            countryRequested: false,
            detectedCountry: classification.detectedCountry,
          },
          privacyNotice,
          citations: validatedCitations,
          retrievedResourceCount: ragContext.resources.length,
          insufficientVerifiedContext: ragContext.insufficientVerifiedContext,
          model: null,
          tokenUsage: NULL_TOKEN_USAGE,
          latencyMs: Date.now() - startedAt,
          retrievedAt: new Date().toISOString(),
        };
        await recordMonitoringSafe({
          payload,
          userId: auth.user.id,
          requestId: monitoringRequestId,
          sanitizedMessage: redactedMessage.sanitizedText,
          topic,
          domainInfo,
          classification,
          retrievedResources: ragContext.resources,
          allowedUrls: ragContext.allowedUrls,
          piiRedacted: privacyNotice.sensitiveDataRedacted,
          hadUnredactedSensitiveInput,
        });
        recentSubmissions.set(dedupSignature, Date.now() + duplicateCooldownMs);
        if (requestDedupKey) {
          recentSubmissions.set(requestDedupKey, Date.now() + duplicateCooldownMs);
        }
        res.json(payload);
        return;
      }

      // 6. Deterministic Country-Specific Support Directory Routing (0 Gemini tokens when verified country records exist)
      if (
        classification.supportDirectoryQuery &&
        classification.detectedCountry &&
        classification.detectedCountries.length === 1
      ) {
        const supportDirectory = buildDeterministicSupportDirectoryResponse(
          classification.detectedCountry,
          ragContext.resources
        );
        if (supportDirectory.matchedCount > 0) {
          const payload: AssistantChatResponse = {
            reply: supportDirectory.reply,
            responseType: 'deterministic_support_directory',
            isAiGenerated: false,
            geminiInvoked: false,
            fallbackUsed: false,
            finishReason: null,
            detectedDomain: domainInfo.detectedDomain,
            safetyNotice: {
              emergencyTriggered: false,
              medicalDisclaimerApplied: false,
              sosDemoNotice: true,
              countryRequested: false,
              detectedCountry: classification.detectedCountry,
            },
            privacyNotice,
            citations: validatedCitations,
            retrievedResourceCount: ragContext.resources.length,
            insufficientVerifiedContext: false,
            model: null,
            tokenUsage: NULL_TOKEN_USAGE,
            latencyMs: Date.now() - startedAt,
            retrievedAt: new Date().toISOString(),
          };
          await recordMonitoringSafe({
            payload,
            userId: auth.user.id,
            requestId: monitoringRequestId,
            sanitizedMessage: redactedMessage.sanitizedText,
            topic,
            domainInfo,
            classification,
            retrievedResources: ragContext.resources,
            allowedUrls: ragContext.allowedUrls,
            piiRedacted: privacyNotice.sensitiveDataRedacted,
            hadUnredactedSensitiveInput,
          });
          recentSubmissions.set(dedupSignature, Date.now() + duplicateCooldownMs);
          if (requestDedupKey) {
            recentSubmissions.set(requestDedupKey, Date.now() + duplicateCooldownMs);
          }
          res.json(payload);
          return;
        }
      }

      // 7. Grounded Gemini API Generation (server-side only, no retries on failure/truncation)
      const geminiResult = await generateGroundedGeminiReply(
        {
          sanitizedMessage: redactedMessage.sanitizedText,
          topic,
          detectedCountry: classification.detectedCountry,
          medicalQuestion: classification.medicalQuestion,
          sanitizedHistory,
          verifiedContextBlock: ragContext.contextBlock,
          insufficientVerifiedContext: ragContext.insufficientVerifiedContext,
        },
        {
          env: deps.env,
          generateFn: deps.generateFn,
          suppressDiagnosticLogs: deps.suppressDiagnosticLogs,
        }
      );

      if (!geminiResult.ok) {
        const reason = geminiResult.reason;
        const rawFallbackReply = buildDeterministicFallbackResponse({
          reason,
          retrievedResources: ragContext.resources,
          medicalQuestion: classification.medicalQuestion,
        });
        const finalFallbackReply = classification.medicalQuestion
          ? ensureMedicalDisclaimer(rawFallbackReply)
          : rawFallbackReply;

        const payload: AssistantChatResponse = {
          reply: finalFallbackReply,
          responseType: 'deterministic_fallback',
          isAiGenerated: false,
          geminiInvoked: geminiResult.geminiInvoked,
          fallbackUsed: true,
          fallbackReason: reason,
          errorMessage: getSanitizedGeminiErrorMessage(reason),
          finishReason: geminiResult.finishReason,
          detectedDomain: domainInfo.detectedDomain,
          safetyNotice: {
            emergencyTriggered: false,
            medicalDisclaimerApplied: hasRequiredMedicalDisclaimer(finalFallbackReply),
            sosDemoNotice: false,
            countryRequested: false,
            detectedCountry: classification.detectedCountry,
          },
          privacyNotice,
          citations: validatedCitations,
          retrievedResourceCount: ragContext.resources.length,
          insufficientVerifiedContext: ragContext.insufficientVerifiedContext,
          model: geminiResult.model,
          providerDiagnostics: geminiResult.diagnostics,
          tokenUsage: geminiResult.tokenUsage,
          latencyMs: Date.now() - startedAt,
          retrievedAt: new Date().toISOString(),
        };
        await recordMonitoringSafe({
          payload,
          userId: auth.user.id,
          requestId: monitoringRequestId,
          sanitizedMessage: redactedMessage.sanitizedText,
          topic,
          domainInfo,
          classification,
          retrievedResources: ragContext.resources,
          allowedUrls: ragContext.allowedUrls,
          piiRedacted: privacyNotice.sensitiveDataRedacted,
          hadUnredactedSensitiveInput,
          responseTruncated: reason === 'GEMINI_RESPONSE_TRUNCATED',
        });
        recentSubmissions.set(dedupSignature, Date.now() + duplicateCooldownMs);
        if (requestDedupKey) {
          recentSubmissions.set(requestDedupKey, Date.now() + duplicateCooldownMs);
        }
        res.json(payload);
        return;
      }

      // 8. Post-Generation Deterministic Safety & Citation Validation
      const outputCheck = validateAssistantOutput({
        rawReply: geminiResult.text,
        allowedUrls: ragContext.allowedUrls,
      });

      if (!outputCheck.valid) {
        const rawRejectedReply = buildDeterministicFallbackResponse({
          reason: 'SAFETY_VALIDATION_REJECTED',
          retrievedResources: ragContext.resources,
          medicalQuestion: classification.medicalQuestion,
        });
        const finalRejectedReply = classification.medicalQuestion
          ? ensureMedicalDisclaimer(rawRejectedReply)
          : rawRejectedReply;

        const payload: AssistantChatResponse = {
          reply: finalRejectedReply,
          responseType: 'deterministic_fallback',
          isAiGenerated: false,
          geminiInvoked: true,
          fallbackUsed: true,
          fallbackReason: 'SAFETY_VALIDATION_REJECTED',
          errorMessage:
            'The generated response did not pass SafeStride safety and citation verification; displaying verified resources instead.',
          finishReason: geminiResult.finishReason,
          detectedDomain: domainInfo.detectedDomain,
          safetyNotice: {
            emergencyTriggered: false,
            medicalDisclaimerApplied: hasRequiredMedicalDisclaimer(finalRejectedReply),
            sosDemoNotice: false,
            countryRequested: false,
            detectedCountry: classification.detectedCountry,
          },
          privacyNotice,
          citations: validatedCitations,
          retrievedResourceCount: ragContext.resources.length,
          insufficientVerifiedContext: ragContext.insufficientVerifiedContext,
          model: geminiResult.model,
          providerDiagnostics: geminiResult.diagnostics,
          tokenUsage: geminiResult.tokenUsage,
          latencyMs: Date.now() - startedAt,
          retrievedAt: new Date().toISOString(),
        };
        await recordMonitoringSafe({
          payload,
          userId: auth.user.id,
          requestId: monitoringRequestId,
          sanitizedMessage: redactedMessage.sanitizedText,
          topic,
          domainInfo,
          classification,
          retrievedResources: ragContext.resources,
          allowedUrls: ragContext.allowedUrls,
          piiRedacted: privacyNotice.sensitiveDataRedacted,
          hadUnredactedSensitiveInput,
        });
        recentSubmissions.set(dedupSignature, Date.now() + duplicateCooldownMs);
        if (requestDedupKey) {
          recentSubmissions.set(requestDedupKey, Date.now() + duplicateCooldownMs);
        }
        res.json(payload);
        return;
      }

      // Programmatically guarantee the required medical disclaimer is present on complete medical AI replies
      const finalReply = classification.medicalQuestion
        ? ensureMedicalDisclaimer(outputCheck.sanitizedText)
        : outputCheck.sanitizedText;

      const payload: AssistantChatResponse = {
        reply: finalReply,
        responseType: 'gemini_grounded',
        isAiGenerated: true,
        geminiInvoked: true,
        fallbackUsed: false,
        finishReason: geminiResult.finishReason,
        detectedDomain: domainInfo.detectedDomain,
        safetyNotice: {
          emergencyTriggered: false,
          medicalDisclaimerApplied: hasRequiredMedicalDisclaimer(finalReply),
          sosDemoNotice: false,
          countryRequested: false,
          detectedCountry: classification.detectedCountry,
        },
        privacyNotice,
        citations: validatedCitations,
        retrievedResourceCount: ragContext.resources.length,
        insufficientVerifiedContext: ragContext.insufficientVerifiedContext,
        model: geminiResult.model,
        providerDiagnostics: geminiResult.diagnostics,
        tokenUsage: geminiResult.tokenUsage,
        latencyMs: Date.now() - startedAt,
        retrievedAt: new Date().toISOString(),
      };

      await recordMonitoringSafe({
        payload,
        userId: auth.user.id,
        requestId: monitoringRequestId,
        sanitizedMessage: redactedMessage.sanitizedText,
        topic,
        domainInfo,
        classification,
        retrievedResources: ragContext.resources,
        allowedUrls: ragContext.allowedUrls,
        piiRedacted: privacyNotice.sensitiveDataRedacted,
        hadUnredactedSensitiveInput,
      });

      recentSubmissions.set(dedupSignature, Date.now() + duplicateCooldownMs);
      if (requestDedupKey) {
        recentSubmissions.set(requestDedupKey, Date.now() + duplicateCooldownMs);
      }
      res.json(payload);
    } catch {
      res.status(500).json({
        error: 'Unable to process assistant request right now.',
        code: 'ASSISTANT_UNEXPECTED_ERROR',
      });
    } finally {
      inFlightKeys.delete(dedupSignature);
      if (requestDedupKey) {
        inFlightKeys.delete(requestDedupKey);
      }
    }
  });

  router.get('/monitoring', async (req: AuthenticatedRequest, res: Response) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const rawTopicCategory =
      typeof req.query.topicCategory === 'string'
        ? req.query.topicCategory.trim()
        : 'all';
    const rawMechanism =
      typeof req.query.mechanism === 'string'
        ? req.query.mechanism.trim()
        : 'all';

    if (!ALLOWED_TOPIC_CATEGORIES.has(rawTopicCategory)) {
      res.status(400).json({
        error: 'Invalid topicCategory monitoring filter.',
        code: 'INVALID_MONITORING_FILTER',
      });
      return;
    }
    if (!ALLOWED_MECHANISMS.has(rawMechanism)) {
      res.status(400).json({
        error: 'Invalid mechanism monitoring filter.',
        code: 'INVALID_MONITORING_FILTER',
      });
      return;
    }

    let persistedRecords: AiMonitoringEventRecord[] = [];
    let persistedReadStatus: 'not_configured' | 'ok' | 'degraded' = 'not_configured';

    if (deps.readPersistedFn) {
      const readRes = await deps.readPersistedFn({
        userId: auth.user.id,
        auth,
      });
      if (readRes.ok) {
        persistedRecords = readRes.records;
        persistedReadStatus = 'ok';
      } else {
        persistedReadStatus = 'degraded';
      }
    } else if (monitoringStore.hasPersistenceConfigured()) {
      const readRes = await fetchUserPersistedMonitoringRecords({
        supabaseClient: auth.supabase,
        userId: auth.user.id,
        limit: 50,
      });
      if (readRes.ok) {
        persistedRecords = readRes.records;
        persistedReadStatus = 'ok';
      } else {
        persistedReadStatus = 'degraded';
      }
    }

    const dashboard = monitoringStore.buildDashboardForUser(auth.user.id, {
      topicCategory: rawTopicCategory as AiUsageTopicCategory | 'all',
      mechanism: rawMechanism as AiResponseMechanism | 'all',
      persistedRecords,
      persistedReadStatus,
    });

    res.json(dashboard);
  });

  router.get(
    '/evaluation-benchmarks',
    async (req: AuthenticatedRequest, res: Response) => {
      const auth = req.auth;
      if (!auth) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const [benchmarkReport, tokenOptimizationReport] = await Promise.all([
        runSyntheticEvaluationBenchmark({
          createRouterFn: createAssistantRouter,
        }),
        runTokenOptimizationBenchmark(),
      ]);

      res.json({
        scenarios: SYNTHETIC_EVALUATION_SCENARIOS,
        totalScenarios: SYNTHETIC_EVALUATION_SCENARIOS.length,
        benchmarkReport,
        tokenOptimizationReport,
        disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
      });
    }
  );

  router.get(
    '/token-optimization',
    async (req: AuthenticatedRequest, res: Response) => {
      const auth = req.auth;
      if (!auth) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const tokenOptimizationReport = await runTokenOptimizationBenchmark();
      res.json(tokenOptimizationReport);
    }
  );

  return router;
}

export default createAssistantRouter();
