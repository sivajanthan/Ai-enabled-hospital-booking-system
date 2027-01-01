import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertOctagon,
  Bot,
  CalendarPlus,
  PhoneCall,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../../api/client';

const QUICK_PROMPTS = [
  'Which doctor should I see for recurring migraines?',
  'Show available Cardiology specialists',
  'I have severe chest pain and shortness of breath',
];

export default function AIChatDrawer({ open, onClose, onOpen, onSelectDoctor }) {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hello! I am the AuraCare AI Concierge powered by GPT-4o-mini. Tell me your general symptoms or which department you need, and I will match you with available specialists.',
      governance: { type: 'SAFE' },
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [disclaimer, setDisclaimer] = useState(
    'AI Governance Active: Scheduling & department guidance only — never medical diagnosis or prescriptions.'
  );
  const endRef = useRef(null);

  useEffect(() => {
    api
      .getChatPolicy()
      .then((res) => {
        if (res?.disclaimer) setDisclaimer(res.disclaimer);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await api.sendChatMessage({
        message: text,
        sessionId,
      });
      if (res.sessionId) setSessionId(res.sessionId);

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          governance: res.governance,
          recommendedDoctors: res.recommendedDoctors || [],
          model: res.model,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: err.message || 'The AI Concierge is temporarily unavailable. Please book directly from the specialists list.',
          governance: { type: 'ERROR' },
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Floating launcher button */}
      {!open && (
        <button
          onClick={onOpen}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 rounded-full bg-gradient-to-r from-teal-600 to-sky-600 px-5 py-3.5 text-sm font-semibold text-white shadow-xl shadow-teal-600/30 transition hover:scale-105 cursor-pointer"
          aria-label="Open AuraCare AI Concierge"
        >
          <Sparkles className="h-4 w-4" />
          <span className="hidden sm:inline">AI Care Concierge</span>
        </button>
      )}

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[2px]">
            <div className="flex-1" onClick={onClose} />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl border-l border-slate-200"
            >
              {/* Header */}
              <div className="flex items-center justify-between bg-slate-900 px-5 py-4 text-white">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-sky-500 text-slate-950">
                    <Bot className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold">AuraCare AI Concierge</div>
                    <div className="flex items-center gap-1.5 text-[11px] text-teal-300">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      OpenAI GPT-4o-mini · Guardrails On
                    </div>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                  aria-label="Close AI Chat"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* AI Governance Disclaimer Banner */}
              <div className="flex items-start gap-2 border-b border-teal-100 bg-teal-50/90 px-4 py-2.5 text-[11px] text-teal-900">
                <ShieldCheck className="h-4 w-4 shrink-0 text-teal-600 mt-0.5" />
                <span>{disclaimer}</span>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-slate-50/70">
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const isEmergency = msg.governance?.type === 'EMERGENCY_ESCALATION';
                  const isBlocked = msg.governance?.type === 'PROMPT_INJECTION_BLOCKED';

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      {isEmergency ? (
                        <div className="w-full rounded-2xl border-2 border-rose-500 bg-rose-50 p-4 text-rose-950 shadow-sm space-y-2.5">
                          <div className="flex items-center gap-2 font-display text-sm font-extrabold text-rose-700">
                            <AlertOctagon className="h-5 w-5 shrink-0" />
                            URGENT MEDICAL EMERGENCY DETECTED
                          </div>
                          <p className="text-xs leading-relaxed">{msg.content}</p>
                          <a
                            href="tel:911"
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
                          >
                            <PhoneCall className="h-4 w-4" />
                            Call Emergency Services (911 / 1990) Now
                          </a>
                        </div>
                      ) : (
                        <div
                          className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-sm ${
                            isUser
                              ? 'bg-slate-900 text-white rounded-br-sm'
                              : isBlocked
                                ? 'bg-amber-50 text-amber-950 border border-amber-300 rounded-bl-sm'
                                : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-sm'
                          }`}
                        >
                          <div className="whitespace-pre-wrap">{msg.content}</div>
                          {msg.model && (
                            <div className="mt-2 text-[10px] text-slate-400">
                              Engine: {msg.model} · Governance: {msg.governance?.type || 'SAFE'}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Clickable recommended doctors returned by governed tool lookup */}
                      {msg.recommendedDoctors?.length > 0 && (
                        <div className="mt-2 w-full space-y-2">
                          {msg.recommendedDoctors.map((doc) => (
                            <div
                              key={doc.id}
                              className="flex items-center justify-between gap-2 rounded-2xl border border-teal-200 bg-white p-3 shadow-xs"
                            >
                              <div>
                                <div className="text-xs font-bold text-slate-900">
                                  {doc.fullName}
                                </div>
                                <div className="text-[11px] text-teal-700">
                                  {doc.specialty} · ${doc.consultationFee}
                                </div>
                              </div>
                              <button
                                onClick={() => {
                                  onSelectDoctor?.(doc);
                                  onClose?.();
                                }}
                                className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700 cursor-pointer shrink-0"
                              >
                                <CalendarPlus className="h-3.5 w-3.5" />
                                Book
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {sending && (
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-teal-500" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-teal-500 [animation-delay:150ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-teal-500 [animation-delay:300ms]" />
                    <span>Checking hospital schedules with AI Governance...</span>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {/* Quick sample prompts */}
              <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 bg-white px-4 py-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-600 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
                className="flex items-center gap-2 border-t border-slate-200 bg-white p-3.5"
              >
                <input
                  type="text"
                  maxLength={600}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Describe symptoms or ask for a specialist..."
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white transition hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
