import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import type {
  AssistantDraftSearch,
  AssistantMessage,
  AssistantResponse,
  SearchLanguage,
} from '../../shared/types';

interface AiAssistantPanelProps {
  language: SearchLanguage;
  onLanguageChange: (lang: SearchLanguage) => void;
  onApplyToSearch: (draft: AssistantDraftSearch) => void;
}

const STARTER_PROMPTS: Record<SearchLanguage, string[]> = {
  auto: [
    'Mera black bag library ke paas kho gaya',
    'I lost my headphones near the Student Union earlier today',
    'मेरी नीली पानी की बोतल जिम के पास खो गई है',
  ],
  en: [
    'I lost my headphones near the Student Union earlier today',
    'I left my water bottle at the Rec Center basketball court',
    'I misplaced my dorm keys and tracker somewhere in Engineering Hall',
  ],
  hinglish: [
    'Meri neeli paani ki botal gym ke paas kho gayi hai',
    'Mere black wireless headphones Student Union mein chhoot gaye',
    'Mera laptop sleeve aur charger library mein reh gaya',
  ],
  hi: [
    'मेरी नीली पानी की बोतल जिम के पास खो गई है',
    'मेरे काले वायरलेस हेडफोन स्टूडेंट यूनियन में छूट गए',
    'मेरी केमिस्ट्री की किताब और कैलकुलेटर क्लास में रह गया',
  ],
};

export function AiAssistantPanel({
  language,
  onLanguageChange,
  onApplyToSearch,
}: AiAssistantPanelProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      role: 'assistant',
      content:
        'Hi! Tell me what you misplaced on campus—even rough details in English, Hindi, or Hinglish—and I will ask a few quick questions to build an accurate AI search query for you.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followUps, setFollowUps] = useState<string[]>(STARTER_PROMPTS[language]);
  const [draftSearch, setDraftSearch] = useState<AssistantDraftSearch | null>(
    null,
  );

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (trimmed.length < 2 || loading) return;

    const nextHistory: AssistantMessage[] = [
      ...messages,
      { role: 'user', content: trimmed },
    ];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages,
          language,
        }),
      });

      const data = (await response.json()) as
        | AssistantResponse
        | { error?: string };

      if (!response.ok || !('reply' in data)) {
        setError(
          'error' in data && data.error
            ? data.error
            : 'Unable to reach CampusFind AI Assistant.',
        );
        return;
      }

      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.reply },
      ]);
      setFollowUps(
        data.suggestedFollowUps.length > 0
          ? data.suggestedFollowUps
          : STARTER_PROMPTS[language],
      );
      if (data.draftSearch && data.draftSearch.readyToSearch) {
        setDraftSearch(data.draftSearch);
      }
    } catch {
      setError('Network error communicating with CampusFind AI Assistant.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  return (
    <section
      aria-label="CampusFind AI Assistant"
      className="grid grid-cols-1 gap-6 lg:grid-cols-12"
    >
      {/* Conversation Panel */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                CampusFind AI Assistant
              </h2>
              <p className="text-xs text-slate-500">
                Guided lost-item intake focused on campus recovery
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="assistant-lang" className="text-xs text-slate-500">
              Language:
            </label>
            <select
              id="assistant-lang"
              value={language}
              onChange={(e) => {
                const nextLang = e.target.value as SearchLanguage;
                onLanguageChange(nextLang);
                setFollowUps(STARTER_PROMPTS[nextLang]);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="auto">Auto-Detect</option>
              <option value="en">English</option>
              <option value="hi">हिंदी (Hindi)</option>
              <option value="hinglish">Hinglish</option>
            </select>
          </div>
        </div>

        {/* Message Stream */}
        <div
          className="flex-1 space-y-4 overflow-y-auto p-6 max-h-[430px]"
          aria-live="polite"
        >
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3 ${
                msg.role === 'user' ? 'flex-row-reverse' : ''
              }`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  msg.role === 'assistant'
                    ? 'border border-blue-200 bg-blue-50 text-blue-700'
                    : 'bg-blue-700 text-white'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <Bot className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <User className="h-4 w-4" aria-hidden="true" />
                )}
              </div>

              <div
                className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'assistant'
                    ? 'border border-slate-200 bg-slate-50 text-slate-800'
                    : 'bg-blue-700 text-white'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
                <Sparkles className="h-4 w-4 animate-spin" aria-hidden="true" />
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                Preparing clarifying questions...
              </div>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mx-6 mb-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
            <span>{error}</span>
          </div>
        )}

        {/* Quick Suggested Replies */}
        {followUps.length > 0 && (
          <div className="border-t border-slate-100 px-6 py-3">
            <p className="text-xs font-medium text-slate-500">
              Quick prompts:
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {followUps.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={loading}
                  onClick={() => void sendMessage(prompt)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-60"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-slate-200 p-4"
        >
          <label htmlFor="assistant-message-input" className="sr-only">
            Describe your lost item to CampusFind AI Assistant
          </label>
          <input
            id="assistant-message-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe color, brand, stickers, or where you last saw your item..."
            maxLength={600}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length < 2}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>
      </div>

      {/* Right Column: Drafted Search Summary Card */}
      <aside className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-bold text-slate-900">
            Search Form Builder
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            As you chat, the assistant structures your clues into a ready-to-run
            lost-item query.
          </p>

          {draftSearch ? (
            <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 text-sm">
              <div>
                <p className="text-xs font-medium text-slate-500">Item Name</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {draftSearch.name}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Synthesized Description
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                  {draftSearch.description}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Last Seen Location
                </p>
                <p className="mt-0.5 text-xs font-medium text-slate-800">
                  {draftSearch.location || 'Not specified'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onApplyToSearch(draftSearch)}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
              >
                <span>Apply to Search Form &amp; Match</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
              Share what you lost, its color/brand, and where you last saw it.
              Once enough clues are collected, a one-click{' '}
              <span className="font-semibold text-slate-800">
                Apply to Search Form
              </span>{' '}
              button will appear here.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Helpful Details to Mention
          </h4>
          <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
            <li>• Primary color, material, or protective case</li>
            <li>• Brand, model size, or edition number</li>
            <li>• Stickers, keychains, carabiners, or engravings</li>
            <li>• Campus building, floor, or nearby café/court</li>
          </ul>
        </div>
      </aside>
    </section>
  );
}
