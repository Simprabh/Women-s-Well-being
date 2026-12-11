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
  Sparkles,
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
    'How do I access the SOS feature?',
    'Where can I view global GBV insights and PCOS wellness charts in SafeStride?',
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

export interface AiAssistantPageProps {
  initialTab?: 'chat' | 'monitoring' | 'benchmarks';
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
    return 'AI Response · Grounded in Verified Guides';
  }
  if (turn.responseType === 'deterministic_emergency') {
    return 'Immediate Safety Guidance';
  }
  if (turn.responseType === 'deterministic_navigation') {
    return 'SafeStride App Guide';
  }
  if (turn.responseType === 'deterministic_support_directory') {
    return 'Verified Support Directory';
  }
  if (turn.fallbackUsed) {
    if (turn.fallbackReason === 'MEDICAL_BOUNDARY_GUARD') {
      return 'Medical Safety Guidance';
    }
    if (turn.fallbackReason === 'PROMPT_INJECTION_GUARD') {
      return 'Safety Boundary Guard';
    }
    if (turn.fallbackReason === 'GEMINI_RESPONSE_TRUNCATED') {
      return 'Verified Resource Summary';
    }
    return 'Verified Resource Guidance';
  }
  return 'SafeStride Educational Response';
}

export function AiAssistantPage({ initialTab = 'chat' }: AiAssistantPageProps) {
  const { session, handleSessionExpired } = useAuth();

  const [workspaceTab, setWorkspaceTab] = useState<'chat' | 'monitoring' | 'benchmarks'>(
    initialTab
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
      setRequestError('Please sign in to ask questions in the SafeStride Assistant.');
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
            'Unable to get a response right now. Please try again.'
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
        'Connection issue while reaching the SafeStride Assistant. Please try again.'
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
      <section className="rounded-2xl bg-gradient-to-br from-[#160F24] via-[#2D1338] to-[#581845] text-white border border-[#3B2B5E] p-6 sm:p-8 space-y-4 shadow-md">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F9A8D4]">
            <Sparkles className="w-3.5 h-3.5 text-[#E84C88]" aria-hidden="true" />
            <span>Private AI Guidance · Grounded in Verified Resources</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            {workspaceTab === 'chat'
              ? 'SafeStride AI Safety & Wellbeing Assistant'
              : 'Technical & AI Evaluation'}
          </h1>
          <p className="text-sm sm:text-base text-[#E2D9F3] max-w-3xl leading-relaxed">
            {workspaceTab === 'chat'
              ? 'Ask questions about personal safety, verified crisis support directories, PCOS education, digital privacy, or navigating SafeStride. Conversations stay strictly in your current session.'
              : 'Dedicated technical evaluation and session telemetry workspace separated from ordinary user support.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="AI Assistant workspace sections"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-white/15"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === 'chat'}
            onClick={() => setWorkspaceTab('chat')}
            className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer w-fit ${
              workspaceTab === 'chat'
                ? 'bg-[#E84C88] text-white'
                : 'bg-white/10 border border-white/20 text-[#E2D9F3] hover:bg-white/15 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Educational Chat</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#DDD6FE] mr-1">
              Technical Evaluation:
            </span>
            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === 'monitoring'}
              onClick={() => setWorkspaceTab('monitoring')}
              className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                workspaceTab === 'monitoring'
                  ? 'bg-[#6D28D9] text-white'
                  : 'bg-white/10 border border-white/20 text-[#E2D9F3] hover:bg-white/15 hover:text-white'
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
              className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                workspaceTab === 'benchmarks'
                  ? 'bg-[#6D28D9] text-white'
                  : 'bg-white/10 border border-white/20 text-[#E2D9F3] hover:bg-white/15 hover:text-white'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Evaluation Benchmarks (22)</span>
            </button>
          </div>
        </div>
      </section>

      {workspaceTab === 'monitoring' || workspaceTab === 'benchmarks' ? (
        <Suspense
          fallback={
            <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-8 flex items-center justify-center gap-2 text-sm text-[#6D28D9] dark:text-[#A78BFA]">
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
              Questions submitted here may be processed by an external AI service to
              provide educational guidance. <strong>Do not enter names, phone numbers,
              addresses, credentials, or personal medical details.</strong> SafeStride
              never shares your profile, contacts, SOS history, or wellness logs, and never
              saves conversations in your account or history.
            </NoticeBanner>

            <NoticeBanner variant="synthetic" title="Emergency &amp; Medical Safety Disclaimer">
              In immediate physical danger, contact your local emergency services directly
              (e.g., 110/112 in Germany, 999 in the UK, 911 in the US). SafeStride SOS
              Demonstration Mode is <strong>demonstration-only</strong>, Personal Safety Mode
              alerts only verified trusted contacts with consent, and SafeStride never contacts
              official responders. This assistant does not diagnose conditions, prescribe
              medications, or replace a clinician.
            </NoticeBanner>
          </div>

          {/* Chat Workspace */}
          <section
            aria-label="SafeStride Educational AI Chat"
            className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] overflow-hidden flex flex-col shadow-xs"
          >
            {/* Topic Tabs & Optional Country Selector */}
            <div className="border-b border-[#DDD6FE] dark:border-[#3B2B5E] px-5 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-[#F5F3FF] dark:bg-[#160F24]">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Assistant topic"
              >
                {TOPICS.map((t) => {
                  const active = topic === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTopic(t)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#6D28D9] text-white'
                          : 'bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD] hover:text-[#1E293B] dark:hover:text-white'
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
                    className="text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF] whitespace-nowrap"
                  >
                    Country (optional):
                  </label>
                  <select
                    id="assistant-country-select"
                    value={selectedCountry}
                    onChange={(e) => setSelectedCountry(e.target.value)}
                    className="min-h-[38px] rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] px-2.5 py-1.5 text-xs text-[#1E293B] dark:text-[#F5F3FF] focus:border-[#6D28D9] dark:focus:border-[#A78BFA] focus:outline-none"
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
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-xs font-medium text-[#475569] dark:text-[#C4B5FD] hover:text-[#1E293B] dark:hover:text-white cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Clear Chat</span>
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
                    <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
                      Suggested {topic} questions
                    </h2>
                    <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
                      Choose a starter question below or type your own (up to{' '}
                      {MAX_MESSAGE_CHARS.toLocaleString()} characters).
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full">
                    {STARTER_PROMPTS[topic].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={sending}
                        onClick={() => void submitQuestion(prompt)}
                        className="min-h-[52px] text-left px-4 py-3 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs sm:text-sm text-[#1E293B] dark:text-[#F5F3FF] hover:border-[#6D28D9] dark:hover:border-[#A78BFA] disabled:opacity-60 transition-colors cursor-pointer"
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
                            ? 'bg-[#6D28D9] text-white'
                            : turn.safetyNotice?.emergencyTriggered
                              ? 'bg-red-50 dark:bg-[#2B1220] border border-red-300 dark:border-red-900 text-[#1E293B] dark:text-white'
                              : 'bg-[#F5F3FF] dark:bg-[#2A1D42] border border-[#DDD6FE] dark:border-[#3B2B5E] text-[#1E293B] dark:text-[#F5F3FF]'
                        }`}
                      >
                        {turn.role === 'assistant' && (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
                            <span className="inline-flex items-center gap-1.5">
                              {turn.safetyNotice?.emergencyTriggered && (
                                <ShieldAlert
                                  className="w-3.5 h-3.5 text-[#DC2626] dark:text-red-400"
                                  aria-hidden="true"
                                />
                              )}
                              <span
                                className={
                                  turn.safetyNotice?.emergencyTriggered
                                    ? 'text-[#DC2626] dark:text-red-300'
                                    : undefined
                                }
                              >
                                {getOriginLabel(turn)}
                              </span>
                            </span>
                          </div>
                        )}

                        {turn.errorMessage && (
                          <div className="rounded-lg bg-white dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] px-3 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{turn.errorMessage}</span>
                          </div>
                        )}

                        <div className="text-sm leading-relaxed">
                          {renderPlainTextParagraphs(turn.content)}
                        </div>

                        {turn.privacyNotice?.sensitiveDataRedacted && (
                          <p className="text-xs text-[#475569] dark:text-[#C4B5FD] bg-white dark:bg-[#160F24] rounded-lg px-3 py-2 border border-[#DDD6FE] dark:border-[#3B2B5E]">
                            Privacy protection: Sensitive items (
                            {turn.privacyNotice.redactionCategories.join(', ')}) were
                            automatically removed before processing.
                          </p>
                        )}

                        {turn.insufficientVerifiedContext &&
                          turn.role === 'assistant' &&
                          !turn.safetyNotice?.emergencyTriggered &&
                          turn.responseType !== 'deterministic_navigation' &&
                          turn.fallbackReason !== 'PROMPT_INJECTION_GUARD' && (
                            <p className="text-xs text-[#475569] dark:text-[#C4B5FD] bg-white dark:bg-[#160F24] rounded-lg px-3 py-2 border border-[#DDD6FE] dark:border-[#3B2B5E]">
                              Verified SafeStride guide matches for this query were limited;
                              no unverified sources were added.
                            </p>
                          )}

                        {turn.citations && turn.citations.length > 0 && (
                          <div className="pt-2 border-t border-[#DDD6FE] dark:border-[#3B2B5E] space-y-2">
                            <p className="text-xs font-semibold text-[#1E293B] dark:text-white">
                              Verified Institutional References ({turn.citations.length})
                            </p>
                            <ul className="space-y-1.5">
                              {turn.citations.map((cit) => {
                                const safeHref = getSafeHttpsHref(cit.source_url);
                                return (
                                  <li
                                    key={`${cit.collection}-${cit.id}`}
                                    className="text-xs text-[#334155] dark:text-[#D8CEEE] bg-white dark:bg-[#160F24] rounded-lg px-3 py-2 border border-[#DDD6FE] dark:border-[#3B2B5E]"
                                  >
                                    <div className="font-semibold text-[#1E293B] dark:text-white">
                                      {cit.title}
                                    </div>
                                    <div className="text-[#475569] dark:text-[#C4B5FD] mt-0.5">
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
                                        className="inline-flex items-center gap-1 text-[#6D28D9] dark:text-[#A78BFA] hover:underline font-medium mt-1 break-all"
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

                      <span className="mt-1 text-[11px] text-[#64748B] dark:text-[#A78BFA] tabular-nums">
                        {turn.topic} · {turn.timestamp}
                      </span>
                    </div>
                  ))}

                  {sending && (
                    <div className="flex items-center gap-2 text-xs font-medium text-[#6D28D9] dark:text-[#A78BFA]">
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Checking verified safety and wellbeing guides...</span>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Inline Error Banner */}
            {requestError && (
              <div className="mx-4 mb-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-[#DC2626] dark:text-red-300 flex items-center justify-between gap-3">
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
              className="border-t border-[#DDD6FE] dark:border-[#3B2B5E] p-4 bg-white dark:bg-[#201633] space-y-2"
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
                  className="flex-1 min-h-[44px] rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] px-4 py-2.5 text-sm text-[#1E293B] dark:text-white placeholder:text-[#64748B] dark:placeholder:text-[#8E7CC3] focus:bg-white dark:focus:bg-[#160F24] focus:border-[#6D28D9] dark:focus:border-[#A78BFA] focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim() || remainingChars < 0}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{sending ? 'Sending...' : 'Send'}</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] dark:text-[#A78BFA]">
                <span>
                  Do not enter personal details. Responses never access your SOS alerts or
                  health logs.
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    remainingChars < 0 ? 'text-[#DC2626] dark:text-red-400 font-semibold' : ''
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
