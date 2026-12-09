import { lazy, Suspense, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ClipboardCheck,
  ExternalLink,
  Loader2,
  MessageSquare,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  AssistantChatResponse,
  AssistantCitation,
  AssistantConversationTurn,
  AssistantFallbackReason,
  AssistantResponseType,
  AssistantTokenUsage,
  AssistantTopic,
} from '../../types/safestride';
import { NoticeBanner } from '../../components/common/NoticeBanner';

const LazyAiMonitoringDashboard = lazy(() =>
  import('./AiMonitoringDashboard').then((mod) => ({
    default: mod.AiMonitoringDashboard,
  }))
);

const MAX_MESSAGE_CHARS = 1200;

const TOPICS: readonly AssistantTopic[] = [
  'Safety Guidance',
  'PCOS Education',
  'GBV Resources',
  'General Wellbeing',
  'App Navigation',
];

const COUNTRY_OPTIONS: readonly string[] = [
  'Germany',
  'United Kingdom',
  'United States',
  'Kenya',
  'France',
  'Canada',
  'Australia',
];

const STARTER_PROMPTS: Record<AssistantTopic, string[]> = {
  'Safety Guidance': [
    'What preventive safety planning steps help when commuting alone in the evening?',
    'How can I audit location sharing and privacy settings on my phone?',
  ],
  'PCOS Education': [
    'What general symptoms do healthcare professionals evaluate for PCOS, and is ultrasound always required?',
    'Which sleep and lifestyle habits are commonly discussed alongside PCOS education?',
  ],
  'GBV Resources': [
    'Which verified domestic abuse support services operate in Germany versus the United Kingdom?',
    'How does SafeStride verify and publish gender-based violence support resources?',
  ],
  'General Wellbeing': [
    'What is a calm grounding exercise to manage evening stress safely?',
    'How can I prepare clear health questions before visiting a clinician?',
  ],
  'App Navigation': [
    'How does SafeStride’s demonstration-only SOS feature work?',
    'Where can I view GBV country analytics and synthetic PCOS charts in SafeStride?',
  ],
};

interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  topic: AssistantTopic;
  content: string;
  timestamp: string;
  responseType?: AssistantResponseType;
  isAiGenerated?: boolean;
  geminiInvoked?: boolean;
  fallbackUsed?: boolean;
  fallbackReason?: AssistantFallbackReason;
  errorMessage?: string;
  citations?: AssistantCitation[];
  insufficientVerifiedContext?: boolean;
  safetyNotice?: AssistantChatResponse['safetyNotice'];
  privacyNotice?: AssistantChatResponse['privacyNotice'];
  model?: string | null;
  tokenUsage?: AssistantTokenUsage;
  latencyMs?: number;
}

function getSafeHttpsHref(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function renderPlainTextParagraphs(text: string) {
  const paragraphs = text.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  return paragraphs.map((paragraph, pIdx) => {
    const lines = paragraph.split('\n');
    return (
      <p key={pIdx} className={pIdx > 0 ? 'mt-2.5' : undefined}>
        {lines.map((line, lIdx) => (
          <span key={lIdx}>
            {lIdx > 0 && <br />}
            {line}
          </span>
        ))}
      </p>
    );
  });
}

function getOriginLabel(turn: ChatMessageItem): string {
  if (turn.role === 'user') return 'You';
  if (turn.responseType === 'gemini_grounded' && turn.isAiGenerated) {
    return 'AI-Generated · Grounded in Verified Resources';
  }
  if (turn.responseType === 'deterministic_emergency') {
    return 'Immediate Safety Response (Deterministic · No AI Call)';
  }
  if (turn.responseType === 'deterministic_navigation') {
    return 'SafeStride Navigation Guide (Deterministic · No AI Call)';
  }
  if (turn.responseType === 'deterministic_support_directory') {
    return 'Verified Support Directory (Deterministic · No AI Call)';
  }
  if (turn.fallbackUsed) {
    if (turn.fallbackReason === 'MEDICAL_BOUNDARY_GUARD') {
      return 'Medical Boundary Refusal (Deterministic · No AI Call)';
    }
    if (turn.fallbackReason === 'PROMPT_INJECTION_GUARD') {
      return 'Safety Boundary Guard (Deterministic · No AI Call)';
    }
    if (turn.fallbackReason === 'GEMINI_RESPONSE_TRUNCATED') {
      return 'Verified Resource Fallback (Incomplete AI Output Withheld)';
    }
    if (turn.geminiInvoked) {
      return 'Verified Resource Fallback (Gemini Call Did Not Complete)';
    }
    return 'Verified Resource Fallback (No AI Call)';
  }
  return 'SafeStride Educational Response';
}

export function AiAssistantPage() {
  const { session, handleSessionExpired } = useAuth();

  const [workspaceTab, setWorkspaceTab] = useState<'chat' | 'monitoring' | 'benchmarks'>(
    'chat'
  );
  const [topic, setTopic] = useState<AssistantTopic>('Safety Guidance');
  const [selectedCountry, setSelectedCountry] = useState<string>('');
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<ChatMessageItem[]>([]);
  const [sending, setSending] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  const inFlightRef = useRef(false);
  const lastSubmittedRef = useRef<{ signature: string; at: number } | null>(null);

  const submitQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || inFlightRef.current) return;

    if (!session?.access_token) {
      setRequestError('Please sign in to ask questions in the SafeStride AI Assistant.');
      return;
    }

    if (trimmed.length > MAX_MESSAGE_CHARS) {
      setRequestError(
        `Please shorten your question to ${MAX_MESSAGE_CHARS} characters or fewer.`
      );
      return;
    }

    const signature = `${topic}::${selectedCountry}::${trimmed.toLowerCase()}`;
    const nowMs = Date.now();
    if (
      lastSubmittedRef.current &&
      lastSubmittedRef.current.signature === signature &&
      nowMs - lastSubmittedRef.current.at < 4000
    ) {
      setRequestError(
        'This exact question was just submitted. Please wait a moment before sending it again.'
      );
      return;
    }

    inFlightRef.current = true;
    lastSubmittedRef.current = { signature, at: nowMs };
    setSending(true);
    setRequestError(null);

    const timeLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const boundedHistory: AssistantConversationTurn[] = turns.slice(-6).map((t) => ({
      role: t.role,
      content: t.content.slice(0, 600),
    }));

    const userTurn: ChatMessageItem = {
      id: `user-${nowMs}`,
      role: 'user',
      topic,
      content: trimmed,
      timestamp: timeLabel,
    };

    setTurns((prev) => [...prev, userTurn]);
    setInput('');

    try {
      const requestId = `req_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          message: trimmed,
          topic,
          country: selectedCountry || undefined,
          history: boundedHistory,
          requestId,
        }),
      });

      if (response.status === 401) {
        await handleSessionExpired();
        return;
      }

      const payload = (await response.json().catch(() => null)) as
        | AssistantChatResponse
        | { error?: string }
        | null;

      if (!response.ok || !payload || !('reply' in payload)) {
        setRequestError(
          (payload as { error?: string } | null)?.error ||
            'Unable to get a response from the SafeStride Assistant right now.'
        );
        return;
      }

      const assistantTurn: ChatMessageItem = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        topic,
        content: payload.reply,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        responseType: payload.responseType,
        isAiGenerated: payload.isAiGenerated,
        geminiInvoked: payload.geminiInvoked,
        fallbackUsed: payload.fallbackUsed,
        fallbackReason: payload.fallbackReason,
        errorMessage: payload.errorMessage,
        citations: payload.citations,
        insufficientVerifiedContext: payload.insufficientVerifiedContext,
        safetyNotice: payload.safetyNotice,
        privacyNotice: payload.privacyNotice,
        model: payload.model,
        tokenUsage: payload.tokenUsage,
        latencyMs: payload.latencyMs,
      };

      setTurns((prev) => [...prev, assistantTurn]);
    } catch {
      setRequestError(
        'Network error while contacting the SafeStride Assistant API. Please try again.'
      );
    } finally {
      inFlightRef.current = false;
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitQuestion(input);
  };

  const handleClearConversation = () => {
    setTurns([]);
    setRequestError(null);
    lastSubmittedRef.current = null;
  };

  const remainingChars = MAX_MESSAGE_CHARS - input.length;

  return (
    <div className="space-y-6">
      {/* Page Header & Workspace Switcher */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#5B4B9E]">
            Server-Side Gemini Integration · Grounded in Verified Firestore Resources
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
            SafeStride Educational AI Assistant
          </h1>
          <p className="text-sm sm:text-base text-[#475569] max-w-3xl leading-relaxed">
            Ask educational questions about women’s safety, GBV support directories, PCOS
            overview, digital privacy, or navigating SafeStride. Responses are generated on
            the server, grounded in verified Firestore records, and remain ephemeral in your
            browser session.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="AI Assistant workspace sections"
          className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFEBF9]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === 'chat'}
            onClick={() => setWorkspaceTab('chat')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              workspaceTab === 'chat'
                ? 'bg-[#101A33] text-white'
                : 'bg-[#F8F6FC] border border-[#DDD5F2] text-[#475569] hover:text-[#101A33]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Educational Chat</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === 'monitoring'}
            onClick={() => setWorkspaceTab('monitoring')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              workspaceTab === 'monitoring'
                ? 'bg-[#101A33] text-white'
                : 'bg-[#F8F6FC] border border-[#DDD5F2] text-[#475569] hover:text-[#101A33]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Monitoring &amp; Token Cost</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === 'benchmarks'}
            onClick={() => setWorkspaceTab('benchmarks')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              workspaceTab === 'benchmarks'
                ? 'bg-[#101A33] text-white'
                : 'bg-[#F8F6FC] border border-[#DDD5F2] text-[#475569] hover:text-[#101A33]'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Evaluation Benchmarks (22)</span>
          </button>
        </div>
      </section>

      {workspaceTab === 'monitoring' || workspaceTab === 'benchmarks' ? (
        <Suspense
          fallback={
            <div className="rounded-2xl bg-white border border-[#DDD5F2] p-8 flex items-center justify-center gap-2 text-sm text-[#5B4B9E]">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Loading telemetry view...</span>
            </div>
          }
        >
          <LazyAiMonitoringDashboard mode={workspaceTab} />
        </Suspense>
      ) : (
        <>
          {/* Privacy & Safety Disclosures */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <NoticeBanner title="External AI Privacy Notice (Ephemeral Session)">
              Questions submitted here may be processed by Google’s Gemini API to generate
              educational answers. <strong>Do not enter names, phone numbers, addresses,
              credentials, or personal medical details.</strong> SafeStride does not send your
              profile, emergency contacts, SOS history, or PCOS symptom logs to Gemini and does
              not store conversations in PostgreSQL or Firestore.
            </NoticeBanner>

            <NoticeBanner variant="synthetic" title="Emergency &amp; Medical Safety Disclaimer">
              In immediate physical danger, contact your local emergency services directly
              (e.g., 110/112 in Germany, 999 in the UK, 911 in the US). SafeStride SOS is{' '}
              <strong>demonstration-only</strong> and never contacts responders. This assistant
              does not diagnose conditions, prescribe medications, or replace a clinician.
            </NoticeBanner>
          </div>

          {/* Chat Workspace */}
          <section
            aria-label="SafeStride Educational AI Chat"
            className="rounded-2xl bg-white border border-[#DDD5F2] overflow-hidden flex flex-col"
          >
        {/* Topic Tabs & Optional Country Selector */}
        <div className="border-b border-[#EFEBF9] px-5 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-[#F8F6FC]">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Assistant topic">
            {TOPICS.map((t) => {
              const active = topic === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopic(t)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#101A33] text-white'
                      : 'bg-white border border-[#DDD5F2] text-[#475569] hover:text-[#101A33]'
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="assistant-country-select"
                className="text-xs font-semibold text-[#101A33] whitespace-nowrap"
              >
                Country (optional):
              </label>
              <select
                id="assistant-country-select"
                value={selectedCountry}
                onChange={(e) => setSelectedCountry(e.target.value)}
                className="rounded-lg border border-[#DDD5F2] bg-white px-2.5 py-1.5 text-xs text-[#101A33] focus:border-[#5B4B9E] focus:outline-none"
              >
                <option value="">Not specified (ask if needed)</option>
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {turns.length > 0 && (
              <button
                type="button"
                onClick={handleClearConversation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD5F2] bg-white text-xs font-medium text-[#475569] hover:text-[#101A33] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear Conversation</span>
              </button>
            )}
          </div>
        </div>

        {/* Message Thread */}
        <div
          aria-live="polite"
          className="p-5 sm:p-6 min-h-[340px] max-h-[560px] overflow-y-auto space-y-5"
        >
          {turns.length === 0 ? (
            <div className="h-full flex flex-col justify-center items-start space-y-4 py-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[#101A33]">
                  Suggested {topic} questions
                </h2>
                <p className="text-sm text-[#475569]">
                  Choose a sample educational question below or write your own question
                  (up to {MAX_MESSAGE_CHARS.toLocaleString()} characters).
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 w-full">
                {STARTER_PROMPTS[topic].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sending}
                    onClick={() => void submitQuestion(prompt)}
                    className="text-left px-4 py-3 rounded-xl border border-[#DDD5F2] bg-[#F8F6FC] text-xs sm:text-sm text-[#101A33] hover:border-[#5B4B9E] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex flex-col ${
                    turn.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-3xl rounded-2xl px-4 py-3.5 text-sm leading-relaxed space-y-3 ${
                      turn.role === 'user'
                        ? 'bg-[#101A33] text-white'
                        : turn.safetyNotice?.emergencyTriggered
                          ? 'bg-[#FEF2F2] border border-[#FECACA] text-[#101A33]'
                          : 'bg-[#F8F6FC] border border-[#DDD5F2] text-[#1E293B]'
                    }`}
                  >
                    {turn.role === 'assistant' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B4B9E] font-semibold">
                        <span className="inline-flex items-center gap-1.5">
                          {turn.safetyNotice?.emergencyTriggered && (
                            <ShieldAlert className="w-3.5 h-3.5 text-[#B91C1C]" aria-hidden="true" />
                          )}
                          <span>{getOriginLabel(turn)}</span>
                        </span>
                        {turn.model && (
                          <span className="font-mono text-[11px] text-[#64748B]">
                            Model: {turn.model}
                          </span>
                        )}
                      </div>
                    )}

                    {turn.errorMessage && (
                      <div className="rounded-lg bg-white border border-[#DDD5F2] px-3 py-2 text-xs text-[#92400E] flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{turn.errorMessage}</span>
                      </div>
                    )}

                    <div className="text-sm leading-relaxed">
                      {renderPlainTextParagraphs(turn.content)}
                    </div>

                    {turn.privacyNotice?.sensitiveDataRedacted && (
                      <p className="text-xs text-[#475569] bg-white rounded-lg px-3 py-2 border border-[#EFEBF9]">
                        Privacy protection: Sensitive items (
                        {turn.privacyNotice.redactionCategories.join(', ')}) were redacted
                        before external processing.
                      </p>
                    )}

                    {turn.insufficientVerifiedContext &&
                      turn.role === 'assistant' &&
                      !turn.safetyNotice?.emergencyTriggered &&
                      turn.responseType !== 'deterministic_navigation' &&
                      turn.fallbackReason !== 'PROMPT_INJECTION_GUARD' && (
                        <p className="text-xs text-[#475569] bg-white rounded-lg px-3 py-2 border border-[#EFEBF9]">
                          Verified SafeStride library records for this specific query were
                          limited or unavailable; no unverified sources were added.
                        </p>
                      )}

                    {turn.citations && turn.citations.length > 0 && (
                      <div className="pt-2 border-t border-[#DDD5F2] space-y-2">
                        <p className="text-xs font-semibold text-[#101A33]">
                          Verified Institutional References ({turn.citations.length})
                        </p>
                        <ul className="space-y-1.5">
                          {turn.citations.map((cit) => {
                            const safeHref = getSafeHttpsHref(cit.source_url);
                            return (
                              <li
                                key={`${cit.collection}-${cit.id}`}
                                className="text-xs text-[#334155] bg-white rounded-lg px-3 py-2 border border-[#EFEBF9]"
                              >
                                <div className="font-semibold text-[#101A33]">
                                  {cit.title}
                                </div>
                                <div className="text-[#475569] mt-0.5">
                                  {cit.source_name} · Verified{' '}
                                  <span className="font-mono">
                                    {cit.last_verified_at.slice(0, 10)}
                                  </span>
                                </div>
                                {safeHref && (
                                  <a
                                    href={safeHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[#5B4B9E] hover:underline font-medium mt-1 break-all"
                                  >
                                    <span>{safeHref}</span>
                                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  </a>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>

                  <span className="mt-1 text-[11px] font-mono text-[#64748B] tabular-nums">
                    {turn.topic} · {turn.timestamp}
                    {turn.role === 'assistant' && turn.latencyMs !== undefined
                      ? ` · ${turn.latencyMs}ms`
                      : ''}
                    {turn.role === 'assistant' && turn.geminiInvoked === false
                      ? ' · No Gemini call (0 tokens)'
                      : ''}
                    {turn.role === 'assistant' &&
                    turn.geminiInvoked === true &&
                    turn.tokenUsage?.totalTokens !== null &&
                    turn.tokenUsage?.totalTokens !== undefined
                      ? ` · ${turn.tokenUsage.totalTokens} tokens (in ${turn.tokenUsage.inputTokens ?? '—'} / out ${turn.tokenUsage.outputTokens ?? '—'})`
                      : ''}
                  </span>
                </div>
              ))}

              {sending && (
                <div className="flex items-center gap-2 text-xs font-medium text-[#5B4B9E]">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Retrieving verified resources and checking safety rules...</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Inline Error Banner */}
        {requestError && (
          <div className="mx-4 mb-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#991B1B] flex items-center justify-between gap-3">
            <span>{requestError}</span>
            <button
              type="button"
              onClick={() => setRequestError(null)}
              className="font-semibold underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Chat Input Composer */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-[#EFEBF9] p-4 bg-white space-y-2"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              id="assistant-chat-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={MAX_MESSAGE_CHARS + 50}
              disabled={sending}
              placeholder={`Ask an educational ${topic.toLowerCase()} question...`}
              aria-label="Message for SafeStride Educational AI Assistant"
              className="flex-1 rounded-xl border border-[#DDD5F2] bg-[#F8F6FC] px-4 py-2.5 text-sm text-[#101A33] placeholder:text-[#64748B] focus:bg-white focus:border-[#5B4B9E] focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sending || !input.trim() || remainingChars < 0}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5B4B9E] text-white text-sm font-semibold hover:bg-[#483A84] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{sending ? 'Sending...' : 'Send'}</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span>
              Do not enter sensitive personal data. Responses never include clinical PCOS
              logs or real SOS alerts.
            </span>
            <span
              className={`font-mono tabular-nums ${
                remainingChars < 0 ? 'text-[#B91C1C] font-semibold' : ''
              }`}
            >
              {input.length}/{MAX_MESSAGE_CHARS} chars
            </span>
          </div>
        </form>
          </section>
        </>
      )}
    </div>
  );
}
