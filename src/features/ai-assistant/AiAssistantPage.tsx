import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bookmark,
  BookmarkPlus,
  Check,
  ClipboardCheck,
  ExternalLink,
  Loader2,
  MessageSquare,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  SAVED_PROMPT_CATEGORIES,
  type AssistantChatResponse,
  type AssistantCitation,
  type AssistantConversationTurn,
  type AssistantFallbackReason,
  type AssistantResponseType,
  type AssistantTokenUsage,
  type AssistantTopic,
  type SavedPromptCategory,
  type SavedPromptRecord,
} from '../../types/safestride';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { ModuleSidebar, ModuleNavButton } from '../../components/layout/ModuleSidebar';
import { useSavedConversations } from './useSavedConversations';
import { SavedConversationsPanel } from './SavedConversationsPanel';
import { SavedPromptsPanel } from './SavedPromptsPanel';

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
  initialTab?: 'chat' | 'saved' | 'monitoring' | 'benchmarks';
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

  const [workspaceTab, setWorkspaceTab] = useState<
    'chat' | 'saved' | 'conversations' | 'monitoring' | 'benchmarks'
  >(initialTab);
  const [topic, setTopic] = useState<AssistantTopic>('Safety Guidance');
  const [selectedCountry, setSelectedCountry] = useState<string>('');
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<ChatMessageItem[]>([]);
  const [sending, setSending] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  const savedChats = useSavedConversations();
  const [saveChatOpen, setSaveChatOpen] = useState(false);
  const [chatTitle, setChatTitle] = useState('');
  const [chatConsent, setChatConsent] = useState(false);
  const [chatSaved, setChatSaved] = useState(false);

  const saveWholeConversation = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatConsent || sending || !turns.length) return;
    const snapshot = turns.map(turn => ({
      role: turn.role,
      content: turn.content,
      timestamp: turn.timestamp,
      topic: turn.topic,
      label: getOriginLabel(turn),
      citations: (turn.citations ?? []).map(c => ({ title: c.title, source_name: c.source_name, source_url: c.source_url })),
      ...(turn.errorMessage ? { notice: turn.errorMessage } : {}),
    }));
    if (await savedChats.save(chatTitle, snapshot)) {
      setSaveChatOpen(false);
      setChatConsent(false);
      setChatSaved(true);
    }
  };

  // Saved prompt composer drawer state (0 Gemini token usage)
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [savePromptText, setSavePromptText] = useState('');
  const [saveSource, setSaveSource] = useState<'draft' | 'sent'>('draft');
  const saveInFlightRef = useRef(false);
  const saveTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (saveDialogOpen) saveTextareaRef.current?.focus();
  }, [saveDialogOpen]);
  const [saveTitle, setSaveTitle] = useState('');
  const [saveCategory, setSaveCategory] = useState<SavedPromptCategory | ''>('');
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [savedRefreshSignal, setSavedRefreshSignal] = useState(0);

  const [sidebarPrompts, setSidebarPrompts] = useState<SavedPromptRecord[]>([]);
  const [sidebarStatus, setSidebarStatus] = useState('Loading saved prompts…');
  useEffect(() => {
    const controller = new AbortController();
    setSidebarStatus('Loading saved prompts…');
    if (!session?.access_token) {
      setSidebarPrompts([]);
      setSidebarStatus('Sign in to save prompts.');
      return () => controller.abort();
    }
    void (async () => {
      try {
        const res = await fetch('/api/saved-prompts', {
          headers: { Authorization: `Bearer ${session.access_token}` },
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Unable to load saved prompts');
        const data = await res.json();
        if (!Array.isArray(data.items)) throw new Error('Invalid saved prompt response');
        if (controller.signal.aborted) return;
        setSidebarPrompts(data.items);
        setSidebarStatus(data.items.length ? '' : 'No saved prompts yet.');
      } catch {
        if (!controller.signal.aborted) {
          setSidebarPrompts([]);
          setSidebarStatus('Saved prompts temporarily unavailable.');
        }
      }
    })();
    return () => controller.abort();
  }, [session?.access_token, savedRefreshSignal, workspaceTab]);

  const inFlightRef = useRef(false);
  const lastSubmittedRef = useRef<{ signature: string; at: number } | null>(null);

  const submitQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || inFlightRef.current || saveChatOpen || savedChats.busy) return;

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

    setChatSaved(false);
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

  const resetSaveDialog = () => {
    setSaveDialogOpen(false);
    setSavePromptText('');
    setSaveTitle('');
    setSaveCategory('');
  };

  const handleClearConversation = () => {
    if (saveInFlightRef.current || inFlightRef.current || savedChats.busy) return;
    setSaveChatOpen(false);
    setChatSaved(false);
    setTurns([]);
    setRequestError(null);
    setSaveFeedback(null);
    resetSaveDialog();
    lastSubmittedRef.current = null;
  };

  const handleOpenSaveDialog = (promptText: string, source: 'draft' | 'sent') => {
    const text = promptText.trim();
    if (!text || text.length > MAX_MESSAGE_CHARS || saveInFlightRef.current) return;
    setSaveFeedback(null);
    setSavePromptText(text);
    setSaveSource(source);
    setSaveTitle('');
    setSaveCategory('');
    setSaveDialogOpen(true);
  };

  const handleConfirmSavePrompt = async (e: FormEvent) => {
    e.preventDefault();
    const text = savePromptText.trim();
    if (!text || saveInFlightRef.current) return;
    if (text.length > MAX_MESSAGE_CHARS) {
      setSaveFeedback({ kind: 'error', text: 'Please shorten the prompt before saving.' });
      return;
    }
    if (!session?.access_token) {
      setSaveFeedback({ kind: 'error', text: 'Please sign in to save prompts.' });
      return;
    }

    saveInFlightRef.current = true;
    setSavingPrompt(true);
    setSaveFeedback(null);
    try {
      const res = await fetch('/api/saved-prompts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          title: saveTitle.trim() || null,
          prompt_text: text,
          category: saveCategory || null,
        }),
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setSaveFeedback({
          kind: 'error',
          text: data?.error || 'Could not save prompt right now.',
        });
        return;
      }
      resetSaveDialog();
      setSavedRefreshSignal((prev) => prev + 1);
      setSaveFeedback({
        kind: 'success',
        text: 'Prompt saved to your Saved Prompts library.',
      });
    } catch {
      setSaveFeedback({
        kind: 'error',
        text: 'Connection issue while saving prompt.',
      });
    } finally {
      saveInFlightRef.current = false;
      setSavingPrompt(false);
    }
  };

  // Explicit reuse: populates input WITHOUT auto-submitting
  const handleUseSavedPrompt = (promptText: string) => {
    setInput(promptText);
    setWorkspaceTab('chat');
    setRequestError(null);
    setSaveFeedback({
      kind: 'success',
      text: 'Saved prompt loaded into the message box. Review it and press Send when ready.',
    });
  };

  const remainingChars = MAX_MESSAGE_CHARS - input.length;

  return (
    <div className="space-y-6">
      <ModuleSidebar>
        <ModuleNavButton active={workspaceTab === 'chat'} onClick={() => setWorkspaceTab('chat')}>Educational Chat</ModuleNavButton>
        <ModuleNavButton active={workspaceTab === 'saved'} onClick={() => setWorkspaceTab('saved')}>Manage Saved Prompts</ModuleNavButton>
        <div className="border-t border-[#DDD6FE] dark:border-[#4C3A75] pt-3 space-y-1">
          <ModuleNavButton active={workspaceTab === 'conversations'} onClick={() => setWorkspaceTab('conversations')}>Saved Conversations</ModuleNavButton>
          {savedChats.status && <p className="px-3 text-xs opacity-75">{savedChats.status}</p>}
          {savedChats.items.map(chat => (
            <ModuleNavButton key={chat.id} active={workspaceTab === 'conversations' && savedChats.selected?.id === chat.id} onClick={() => { if (!savedChats.busy) { setWorkspaceTab('conversations'); void savedChats.open(chat.id); } }}>
              <span className="block truncate">{chat.title}</span>
            </ModuleNavButton>
          ))}
        </div>
        <div className="border-t border-[#DDD6FE] dark:border-[#4C3A75] pt-3 space-y-1">
          <p className="px-3 text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">Saved Prompts</p>
          {sidebarStatus && <p className="px-3 text-xs text-[#64748B] dark:text-[#C4B5FD]">{sidebarStatus}</p>}
          {sidebarPrompts.map(prompt => (
            <ModuleNavButton key={prompt.id} onClick={() => handleUseSavedPrompt(prompt.prompt_text)}>
              <span className="block truncate">{prompt.title || prompt.prompt_text}</span>
            </ModuleNavButton>
          ))}
        </div>
        <div className="border-t border-[#DDD6FE] dark:border-[#4C3A75] pt-3">
          <p className="px-3 text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">Technical Evaluation</p>
          <ModuleNavButton active={workspaceTab === 'monitoring'} onClick={() => setWorkspaceTab('monitoring')}>Monitoring &amp; Token Cost</ModuleNavButton>
          <ModuleNavButton active={workspaceTab === 'benchmarks'} onClick={() => setWorkspaceTab('benchmarks')}>Evaluation Benchmarks (22)</ModuleNavButton>
        </div>
      </ModuleSidebar>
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
              : workspaceTab === 'saved'
                ? 'Saved AI Prompts'
                : workspaceTab === 'conversations' ? 'Saved Conversations' : 'Technical & AI Evaluation'}
          </h1>
          <p className="text-sm sm:text-base text-[#E2D9F3] max-w-3xl leading-relaxed">
            {workspaceTab === 'chat'
              ? 'Ask questions about personal safety, verified crisis support directories, PCOS education, digital privacy, or navigating SafeStride. Your chat stays in the current session unless you explicitly save it.'
              : workspaceTab === 'saved'
                ? 'Organize and reuse prompts you choose to save voluntarily. Saved prompts never send automatically.'
                : workspaceTab === 'conversations' ? 'Read previously saved questions and replies without sending a new AI request.' : 'Dedicated technical evaluation and session telemetry workspace separated from ordinary user support.'}
          </p>
        </div>


      </section>

      {workspaceTab === 'monitoring' || workspaceTab === 'benchmarks' ? (
        <Suspense
          fallback={
            <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-8 flex items-center justify-center gap-2 text-sm text-[#6D28D9] dark:text-[#C4B5FD]">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Loading telemetry view...</span>
            </div>
          }
        >
          <LazyAiMonitoringDashboard mode={workspaceTab} />
        </Suspense>
      ) : workspaceTab === 'conversations' ? (
        <SavedConversationsPanel conversation={savedChats.selected} busy={savedChats.busy} status={savedChats.status} onDelete={id => void savedChats.remove(id)} />
      ) : workspaceTab === 'saved' ? (
        <SavedPromptsPanel
          onUsePrompt={handleUseSavedPrompt}
          refreshSignal={savedRefreshSignal}
          onChanged={() => setSavedRefreshSignal(prev => prev + 1)}
        />
      ) : (
        <>
          {/* Privacy & Safety Disclosures */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <NoticeBanner title="AI Privacy &amp; Saved Conversations">
              Questions submitted here may be processed by an external AI service to
              provide educational guidance. <strong>Do not enter names, phone numbers,
              addresses, credentials, or personal medical details.</strong> SafeStride
              does not automatically send your profile, contacts, SOS history or wellness logs to the AI. Chats are not stored automatically; only conversations you explicitly save are retained in your private account.
            </NoticeBanner>

            <NoticeBanner variant="synthetic" title="Emergency &amp; Medical Safety Disclaimer">
              In immediate physical danger, contact your local emergency services directly
              (e.g., 110/112 in Germany, 999 in the UK, 911 in the US). SafeStride SOS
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
                  <button type="button" disabled={sending || savedChats.busy || !session?.access_token}
                    onClick={() => { setChatTitle('Conversation ' + new Date().toLocaleDateString()); setChatConsent(false); setSaveChatOpen(true); setChatSaved(false); }}
                    className="min-h-[38px] rounded-xl bg-[#581845] dark:bg-[#6D28D9] text-white px-3 py-2 text-xs font-semibold disabled:opacity-50">
                    Save conversation
                  </button>
                )}
                {turns.length > 0 && (
                  <button
                    type="button"
                    disabled={sending || savingPrompt || savedChats.busy}
                    onClick={handleClearConversation}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-xs font-medium text-[#475569] dark:text-[#C4B5FD] hover:text-[#1E293B] dark:hover:text-white cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Clear Chat</span>
                  </button>
                )}
              </div>
            </div>

            {saveChatOpen && <form onSubmit={saveWholeConversation} className="p-4 border-b border-[#C4B5FD] dark:border-[#4C3A75] space-y-3">
              <h2 className="font-semibold">Save this whole conversation</h2>
              <p className="text-sm">All {turns.length} displayed messages and their references will be saved in your account. Review them before saving. Saved chats remain after sign-out or Quick Exit until you delete them. Do not save identifying or confidential details.</p>
              <label className="block text-sm">Conversation title
                <input required maxLength={120} value={chatTitle} onChange={e => setChatTitle(e.target.value)} disabled={savedChats.busy} className="block w-full rounded-lg border p-2 mt-1 bg-white dark:bg-[#23183A]" />
              </label>
              <label className="flex gap-2 items-start text-sm"><input type="checkbox" required checked={chatConsent} onChange={e => setChatConsent(e.target.checked)} disabled={savedChats.busy} /> I choose to store this entire conversation in my account.</label>
              {savedChats.status && <p role="status" className="text-sm">{savedChats.status}</p>}
              <div className="flex gap-2">
                <button type="submit" disabled={!chatConsent || !chatTitle.trim() || sending || savedChats.busy} className="rounded-lg bg-[#6D28D9] text-white px-4 py-2 text-sm font-semibold disabled:opacity-50">{savedChats.busy ? 'Saving…' : 'Save full chat'}</button>
                <button type="button" disabled={savedChats.busy} onClick={() => setSaveChatOpen(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
              </div>
            </form>}
            {chatSaved && <p role="status" className="p-3 text-sm text-green-700 dark:text-green-300">Conversation saved. Open it again from Saved Conversations on the left.</p>}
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
                        disabled={sending || saveChatOpen || savedChats.busy}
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

                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="text-[11px] text-[#64748B] dark:text-[#A78BFA] tabular-nums">
                          {turn.topic} · {turn.timestamp}
                        </span>
                        {turn.role === 'user' && (
                          <button
                            type="button"
                            disabled={!session?.access_token || savingPrompt}
                            onClick={() => handleOpenSaveDialog(turn.content, 'sent')}
                            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-[#581845] dark:text-[#D8CCF5] hover:bg-[#EDE9FE] dark:hover:bg-[#312250] disabled:opacity-50 cursor-pointer"
                            aria-label="Save this previously asked question"
                          >
                            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            Save question
                          </button>
                        )}
                      </div>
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

            {/* Save Prompt Feedback */}
            {saveFeedback && (
              <div
                role="status"
                className={`mx-4 mb-2 rounded-xl border px-4 py-2 text-xs flex items-center justify-between gap-2 ${
                  saveFeedback.kind === 'success'
                    ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-[#15803D] dark:text-emerald-300'
                    : 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/45 text-[#DC2626] dark:text-red-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {saveFeedback.kind === 'success' && (
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{saveFeedback.text}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSaveFeedback(null)}
                  className="underline font-semibold cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Inline Save Prompt Drawer */}
            {saveDialogOpen && (
              <form
                onSubmit={handleConfirmSavePrompt}
                aria-label="Save prompt"
                className="mx-4 mb-3 rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] bg-[#F5F3FF] dark:bg-[#19112A] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-[#1E293B] dark:text-white">
                      {saveSource === 'sent' ? 'Save Previously Asked Question' : 'Save Current Prompt'}
                    </p>
                    <p className="text-[11px] text-[#475569] dark:text-[#D8CCF5]">
                      Review or edit the text before saving it to your private library. Remove personal names, phone numbers, addresses, or private medical details.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingPrompt}
                    onClick={resetSaveDialog}
                    aria-label="Cancel saving prompt"
                    className="p-1 rounded-lg text-[#475569] dark:text-[#D8CCF5] hover:bg-white dark:hover:bg-[#2B1E47] cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E293B] dark:text-white">Question to save</span>
                  <textarea
                    ref={saveTextareaRef}
                    value={savePromptText}
                    onChange={(e) => setSavePromptText(e.target.value)}
                    disabled={savingPrompt}
                    maxLength={MAX_MESSAGE_CHARS}
                    rows={3}
                    required
                    className="w-full rounded-lg border border-[#C4B5FD] dark:border-[#5B4689] bg-white dark:bg-[#23183A] px-3 py-2 text-sm text-[#1E293B] dark:text-[#F5F3FF] resize-y"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    maxLength={120}
                    value={saveTitle}
                    disabled={savingPrompt}
                    onChange={(e) => setSaveTitle(e.target.value)}
                    placeholder="Optional title (e.g., PCOS doctor questions)"
                    aria-label="Optional saved prompt title"
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#C4B5FD] dark:border-[#5B4689] bg-white dark:bg-[#23183A] text-xs text-[#1E293B] dark:text-[#F5F3FF]"
                  />
                  <select
                    value={saveCategory}
                    disabled={savingPrompt}
                    onChange={(e) => setSaveCategory(e.target.value as SavedPromptCategory | '')}
                    aria-label="Optional saved prompt category"
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#C4B5FD] dark:border-[#5B4689] bg-white dark:bg-[#23183A] text-xs text-[#1E293B] dark:text-[#F5F3FF]"
                  >
                    <option value="">No category</option>
                    {SAVED_PROMPT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={savingPrompt}
                    onClick={resetSaveDialog}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#C4B5FD] dark:border-[#4C3A75] text-xs font-semibold text-[#475569] dark:text-[#D8CCF5] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPrompt || !savePromptText.trim() || savePromptText.trim().length > MAX_MESSAGE_CHARS}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {savingPrompt ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{savingPrompt ? 'Saving...' : 'Save to Library'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Chat Input Composer */}
            <form
              onSubmit={handleSubmit}
              className="border-t border-[#C4B5FD] dark:border-[#4C3A75] p-4 bg-white dark:bg-[#23183A] space-y-2"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <input
                  id="assistant-chat-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={MAX_MESSAGE_CHARS + 50}
                  disabled={sending || saveChatOpen || savedChats.busy}
                  placeholder={`Ask an educational ${topic.toLowerCase()} question...`}
                  aria-label="Message for SafeStride Educational AI Assistant"
                  className="flex-1 min-h-[44px] rounded-xl border border-[#C4B5FD] dark:border-[#5B4689] bg-[#F5F3FF] dark:bg-[#19112A] px-4 py-2.5 text-sm text-[#1E293B] dark:text-white placeholder:text-[#64748B] dark:placeholder:text-[#A799CC] focus:bg-white dark:focus:bg-[#19112A] focus:border-[#6D28D9] dark:focus:border-[#A78BFA] focus:outline-none disabled:opacity-60"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={sending || savingPrompt || !input.trim() || remainingChars < 0}
                    onClick={() => handleOpenSaveDialog(input, 'draft')}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#C4B5FD] dark:border-[#5B4689] bg-[#F5F3FF] dark:bg-[#19112A] text-[#581845] dark:text-[#F5F3FF] hover:bg-[#EDE9FE] dark:hover:bg-[#312250] text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                    <span>Save Prompt</span>
                  </button>
                  <button
                    type="submit"
                    disabled={sending || saveChatOpen || savedChats.busy || !input.trim() || remainingChars < 0}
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
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] dark:text-[#D8CCF5]">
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
