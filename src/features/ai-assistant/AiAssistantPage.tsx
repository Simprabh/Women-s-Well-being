import { useState, type FormEvent } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { NoticeBanner } from '../../components/common/NoticeBanner';

type AssistantTopic = 'Safety Guidance' | 'PCOS Education' | 'GBV Resources' | 'General Wellbeing';

interface PreviewTurn {
  id: string;
  role: 'user' | 'system-notice';
  topic: AssistantTopic;
  content: string;
  timestamp: string;
}

const STARTER_PROMPTS: Record<AssistantTopic, string[]> = {
  'Safety Guidance': [
    'What are practical situational awareness habits for evening commutes?',
    'How can I audit location-sharing permissions on my phone?',
  ],
  'PCOS Education': [
    'What symptoms do clinicians look for when evaluating PCOS?',
    'Which lifestyle and sleep habits support PCOS symptom tracking?',
  ],
  'GBV Resources': [
    'What confidential support options exist for someone experiencing abuse?',
    'How does a digital safety plan protect privacy on shared devices?',
  ],
  'General Wellbeing': [
    'Suggest a calm 5-minute grounding routine for stressful evenings.',
    'How can I organize my personal health questions before a doctor visit?',
  ],
};

export function AiAssistantPage() {
  const [topic, setTopic] = useState<AssistantTopic>('Safety Guidance');
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<PreviewTurn[]>([]);

  const topics: AssistantTopic[] = [
    'Safety Guidance',
    'PCOS Education',
    'GBV Resources',
    'General Wellbeing',
  ];

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userTurn: PreviewTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      topic,
      content: trimmed,
      timestamp: now,
    };
    const statusTurn: PreviewTurn = {
      id: `s-${Date.now() + 1}`,
      role: 'system-notice',
      topic,
      content:
        'Gemini API integration is scheduled for Day 6 (following model identifier verification). No AI response was generated or simulated in Day 1, and this message is not stored in any database.',
      timestamp: now,
    };

    setTurns((prev) => [...prev, userTurn, statusTurn]);
    setInput('');
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-2">
        <p className="text-xs font-semibold text-[#5B4B9E]">
          Ephemeral Assistant Interface (Gemini Integration Scheduled Day 6)
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
          Safestride AI Assistant
        </h1>
        <p className="text-sm sm:text-base text-[#475569] max-w-2xl leading-relaxed">
          Designed for server-side Gemini responses grounded in verified educational and
          support records. Conversations remain ephemeral in session memory and are never
          persisted by default.
        </p>
      </section>

      <NoticeBanner title="Day 1 UI Preview — Gemini API Not Connected Yet">
        This interface previews the chat layout, topic selection, and privacy controls.
        Live Gemini model calls and token/evaluation logging will be implemented on Days
        6–7.
      </NoticeBanner>

      {/* Chat Workspace Container */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] overflow-hidden flex flex-col">
        {/* Topic Selector Bar */}
        <div className="border-b border-[#EFEBF9] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-[#F8F6FC]">
          <div className="flex flex-wrap items-center gap-1.5">
            {topics.map((t) => {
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
          {turns.length > 0 && (
            <button
              type="button"
              onClick={() => setTurns([])}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#101A33] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear Session
            </button>
          )}
        </div>

        {/* Message Thread */}
        <div className="p-5 sm:p-6 min-h-[320px] max-h-[460px] overflow-y-auto space-y-4">
          {turns.length === 0 ? (
            <div className="h-full flex flex-col justify-center items-start space-y-4 py-6">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[#101A33]">
                  Start a topic-focused question ({topic})
                </h2>
                <p className="text-sm text-[#475569]">
                  Select a sample prompt below or type your own message to test the Day 1
                  chat interface.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {STARTER_PROMPTS[topic].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setInput(prompt)}
                    className="text-left px-3.5 py-2.5 rounded-xl border border-[#DDD5F2] bg-[#F8F6FC] text-xs sm:text-sm text-[#101A33] hover:border-[#5B4B9E] transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex flex-col ${
                  turn.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    turn.role === 'user'
                      ? 'bg-[#101A33] text-white'
                      : 'bg-[#F8F6FC] border border-[#DDD5F2] text-[#334155]'
                  }`}
                >
                  <p>{turn.content}</p>
                </div>
                <span className="mt-1 text-[11px] font-mono text-[#64748B] tabular-nums">
                  {turn.topic} · {turn.timestamp}
                </span>
              </div>
            ))
          )}
        </div>

        {/* Input Composer */}
        <form
          onSubmit={handleSend}
          className="border-t border-[#EFEBF9] p-4 bg-white flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask a ${topic.toLowerCase()} question...`}
            aria-label="Message for Safestride AI Assistant"
            className="flex-1 rounded-xl border border-[#DDD5F2] bg-[#F8F6FC] px-4 py-2.5 text-sm text-[#101A33] placeholder:text-[#64748B] focus:bg-white focus:border-[#5B4B9E] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5B4B9E] text-white text-sm font-semibold hover:bg-[#483A84] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>
      </section>
    </div>
  );
}
