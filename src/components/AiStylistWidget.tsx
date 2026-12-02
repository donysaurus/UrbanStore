import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, MessageSquare, Send, Sparkles, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/useAuth';
import { AiChatMessage, askUrbanStoreAi } from '../services/aiAssistantService';
import { syncMyAiQuotaToSupabase } from '../services/storeService';

const MAX_CHATS_PER_DAY = 5;
const RESET_WINDOW_MS = 24 * 60 * 60 * 1000;

interface QuotaState {
  count: number;
  firstChatAt: number | null;
}

function getQuotaStorageKey(userId?: string | null): string {
  return `urbanstore_ai_quota_${userId || 'guest'}`;
}

function getHistoryStorageKey(userId?: string | null): string {
  return `urbanstore_ai_history_${userId || 'guest'}`;
}

function readChatHistory(storageKey: string, fallback: AiChatMessage[]): AiChatMessage[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function saveChatHistory(storageKey: string, messages: AiChatMessage[]): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(messages));
  } catch {
    // ignore storage quota errors
  }
}

function readQuota(storageKey: string): QuotaState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { count: 0, firstChatAt: null };
    const parsed = JSON.parse(raw) as QuotaState;
    if (
      parsed.firstChatAt &&
      Date.now() - parsed.firstChatAt >= RESET_WINDOW_MS
    ) {
      const resetState = { count: 0, firstChatAt: null };
      localStorage.setItem(storageKey, JSON.stringify(resetState));
      return resetState;
    }
    return {
      count: Number(parsed.count) || 0,
      firstChatAt: parsed.firstChatAt ?? null,
    };
  } catch {
    return { count: 0, firstChatAt: null };
  }
}

function saveQuota(storageKey: string, state: QuotaState): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

const INITIAL_GREETING: AiChatMessage = {
  role: 'model',
  text: 'Halo! Saya CS dan Stylist UrbanStore. Ada yang bisa saya bantu? Sebutkan Berat Badan (BB) dan Tinggi Badan (TB) Anda jika ingin rekomendasi ukuran yang pas dari katalog kami.',
};

const QUICK_PROMPTS = [
  'Rekomendasi size BB 65kg TB 172cm',
  'Produk apa saja yang ready stok?',
  'Info ongkir & batas bayar',
];

export const AiStylistWidget: React.FC = () => {
  const { user, profile, refreshProfile } = useAuth();
  const { products } = useStore();
  const storageKey = getQuotaStorageKey(user?.id);
  const historyKey = getHistoryStorageKey(user?.id);

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<AiChatMessage[]>(() =>
    readChatHistory(historyKey, [INITIAL_GREETING])
  );
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quota, setQuota] = useState<QuotaState>(() => readQuota(storageKey));
  const [nowMs, setNowMs] = useState(() => Date.now());

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuota(readQuota(storageKey));
    setMessages(readChatHistory(historyKey, [INITIAL_GREETING]));
  }, [historyKey, storageKey]);

  // Refresh profile when chat opens so Admin quota resets apply immediately
  useEffect(() => {
    if (isOpen && user) {
      refreshProfile();
    }
  }, [isOpen, refreshProfile, user]);

  // Sync Supabase profile quota & admin reset state into local quota
  useEffect(() => {
    if (!user || !profile) return;
    const dbCount = profile.aiChatCount ?? 0;
    const dbFirstAt = profile.aiFirstChatAt ? new Date(profile.aiFirstChatAt).getTime() : null;
    const dbResetAt = profile.aiQuotaResetAt ? new Date(profile.aiQuotaResetAt).getTime() : 0;

    setQuota((prev) => {
      if (dbResetAt > 0 && (!prev.firstChatAt || dbResetAt >= prev.firstChatAt) && dbCount === 0) {
        const cleared = { count: 0, firstChatAt: null };
        saveQuota(storageKey, cleared);
        return cleared;
      }
      if (dbCount > prev.count && dbFirstAt && Date.now() - dbFirstAt < RESET_WINDOW_MS) {
        const synced = { count: dbCount, firstChatAt: dbFirstAt };
        saveQuota(storageKey, synced);
        return synced;
      }
      return prev;
    });
  }, [profile, storageKey, user]);

  useEffect(() => {
    saveChatHistory(historyKey, messages);
  }, [historyKey, messages]);

  const handleClearChat = () => {
    const resetMessages = [INITIAL_GREETING];
    setMessages(resetMessages);
    setErrorMsg(null);
    saveChatHistory(historyKey, resetMessages);
  };

  useEffect(() => {
    if (!isOpen || !quota.firstChatAt) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (quota.firstChatAt && current - quota.firstChatAt >= RESET_WINDOW_MS) {
        setQuota(readQuota(storageKey));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, quota.firstChatAt, storageKey]);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, messages, sending]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const currentQuota = quota;
  const remainingChats = Math.max(0, MAX_CHATS_PER_DAY - currentQuota.count);
  const isLimitReached = remainingChats <= 0;

  const resetRemainingMs = currentQuota.firstChatAt
    ? Math.max(0, currentQuota.firstChatAt + RESET_WINDOW_MS - nowMs)
    : 0;

  const formatResetCountdown = (ms: number): string => {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${String(hours).padStart(2, '0')}j ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}d`;
  };

  const resetCountdownText = currentQuota.firstChatAt
    ? formatResetCountdown(resetRemainingMs)
    : null;

  const handleSend = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || sending) return;

    const latestQuota = readQuota(storageKey);
    if (latestQuota.count >= MAX_CHATS_PER_DAY) {
      setQuota(latestQuota);
      setErrorMsg('Batas 5 chat per 24 jam sudah tercapai. Silakan coba lagi setelah reset.');
      return;
    }

    setErrorMsg(null);
    if (!textToSend) setInput('');

    const nextMessages: AiChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextMessages);
    setSending(true);

    const res = await askUrbanStoreAi({
      history: messages.slice(1), // exclude static greeting
      userMessage: trimmed,
      products,
    });

    setSending(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    const updatedQuota: QuotaState = {
      count: latestQuota.count + 1,
      firstChatAt: latestQuota.firstChatAt ?? Date.now(),
    };
    saveQuota(storageKey, updatedQuota);
    setQuota(updatedQuota);

    if (user) {
      syncMyAiQuotaToSupabase(user.id, updatedQuota.count, updatedQuota.firstChatAt);
    }

    setMessages((prev) => [...prev, { role: 'model', text: res.reply }]);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 print:hidden">
      {/* Chat Window */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="UrbanStore AI Customer Service & Stylist"
          className="mb-3 w-[calc(100vw-2.5rem)] sm:w-[380px] h-[520px] max-h-[80vh] bg-canvas border border-ink shadow-xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-ink text-canvas flex items-center justify-between gap-3 shrink-0">
            <div>
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-terracotta" />
                <span className="text-[12px] font-semibold uppercase tracking-widest">
                  UrbanStore Stylist &amp; CS
                </span>
              </div>
              <p className="text-[11px] text-neutral-300 mt-0.5 tabular-nums">
                Sisa {remainingChats}/{MAX_CHATS_PER_DAY} chat ·{' '}
                {resetCountdownText ? `Reset ${resetCountdownText}` : 'Reset 24 jam sejak chat ke-1'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 1 && (
                <button
                  type="button"
                  title="Hapus Riwayat Chat"
                  aria-label="Hapus Riwayat Chat"
                  onClick={handleClearChat}
                  className="p-1.5 text-neutral-300 hover:text-terracotta cursor-pointer inline-flex items-center gap-1 text-[10px] uppercase tracking-wider"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              )}
              <button
                type="button"
                aria-label="Tutup Chat AI"
                onClick={() => setIsOpen(false)}
                className="p-1 text-neutral-300 hover:text-canvas cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-surface-alt">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line border ${
                    msg.role === 'user'
                      ? 'bg-ink text-canvas border-ink'
                      : 'bg-canvas text-ink border-hairline'
                  }`}
                >
                  {msg.role === 'model'
                    ? msg.text.split(/(\/product\/[a-zA-Z0-9-_]+)/g).map((part, partIdx) => {
                        if (/^\/product\/[a-zA-Z0-9-_]+$/.test(part)) {
                          const slug = part.replace('/product/', '');
                          const matched = products.find((p) => p.slug === slug);
                          return (
                            <Link
                              key={partIdx}
                              to={part}
                              onClick={() => setIsOpen(false)}
                              className="inline-flex items-center gap-1 my-1 px-2.5 py-1 bg-surface-alt border border-ink text-[11px] font-semibold uppercase tracking-wider text-ink hover:bg-ink hover:text-canvas transition-colors"
                            >
                              <span>{matched ? `Lihat ${matched.name}` : 'Lihat Detail Produk'}</span>
                              <ArrowUpRight className="w-3 h-3 shrink-0" />
                            </Link>
                          );
                        }
                        return <React.Fragment key={partIdx}>{part}</React.Fragment>;
                      })
                    : msg.text}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 text-[12px] text-muted-slate bg-canvas border border-hairline">
                  Stylist sedang mengetik...
                </div>
              </div>
            )}

            {messages.length === 1 && !isLimitReached && (
              <div className="pt-2 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSend(q)}
                    className="px-2.5 py-1.5 bg-canvas border border-hairline text-[11px] text-ink hover:border-ink transition-colors cursor-pointer text-left"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Error / Limit Notice */}
          {(errorMsg || isLimitReached) && (
            <div className="px-3.5 py-2 bg-canvas border-t border-hairline text-[11px] text-terracotta font-medium tabular-nums">
              {errorMsg ||
                `Kuota 5 chat habis.${resetCountdownText ? ` Reset otomatis dalam ${resetCountdownText}.` : ''}`}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 bg-canvas border-t border-hairline flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              disabled={sending || isLimitReached}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isLimitReached
                  ? 'Kuota 5 chat/24 jam telah habis'
                  : 'Tanya size (BB/TB) atau produk...'
              }
              className="flex-1 h-10 px-3 bg-surface-alt border border-hairline text-[13px] text-ink focus:outline-none focus:border-ink disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sending || isLimitReached || !input.trim()}
              aria-label="Kirim Pesan"
              className="h-10 px-3.5 bg-ink text-canvas hover:bg-neutral-800 disabled:bg-neutral-400 transition-colors cursor-pointer inline-flex items-center justify-center"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label="Buka Customer Service AI UrbanStore"
        className="h-12 px-4 bg-ink text-canvas border border-ink shadow-lg hover:bg-neutral-800 transition-colors inline-flex items-center gap-2.5 cursor-pointer"
      >
        <MessageSquare className="w-4 h-4 text-terracotta" />
        <span className="text-[11px] font-semibold uppercase tracking-widest">
          {isOpen ? 'Tutup CS AI' : 'CS & Stylist AI'}
        </span>
      </button>
    </div>
  );
};
