import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bug,
  HelpCircle,
  Lightbulb,
  Loader2,
  MessageCircle,
  Mic,
  Search,
  Send,
  Square,
  X,
} from 'lucide-react';
import { BACKEND_BASE_URL, type HelpLogEntry } from '../aser/hubStore';

type HelpTab = 'chat' | 'faq' | 'log';
type HelpCategory = 'question' | 'bug' | 'suggestion';

interface Props {
  open: boolean;
  onClose: () => void;
  screenLabel: string;
  helpLog: HelpLogEntry[];
  onAppendHelpEntry: (entry: Omit<HelpLogEntry, 'ts' | 'day' | 'time'>) => void;
}

const FAQ_ITEMS: Array<{ id: string; tag: string; qAr: string; aAr: string }> = [
  {
    id: 'faq_audio',
    tag: 'Audio',
    qAr: 'إزاي أشغل كل التسجيلات الصوتية بدون نت (أوفلاين)؟',
    aAr: 'من شاشة Today أو Subjects اضغط Download All Audio. هينزّل الـ ١٢٩ تسجيل للـ ٥ مواد ويربطهم تلقائياً بكل التطبيقات. لو فيه تسجيل وقف، اضغط Status ← Retry Failed.',
  },
  {
    id: 'faq_pages',
    tag: 'Bootcamp',
    qAr: 'إيه نظام المعسكر المغلق (٨ جولات + ٢ امتحان PDF يومياً)؟',
    aAr: 'عشان تخلص الـ ٣٨٧ سؤال ٣ مرات قبل امتحانات ١٤ يناير: يومياً ٨ جولات سريعة (١٢ دقيقة لكل جولة و٣ دقايق راحة) + ٢ امتحان PDF كامل بوقت اللجنة الحقيقي من الكراسة بالكتابة أو الصوت 🎙️. وكل نقطة ضعف في الامتحان بتتضاف تلقائياً لأولوية بكرة!',
  },
  {
    id: 'faq_repeat',
    tag: 'Counters',
    qAr: 'يعني إيه عداد 2x و 3x+ في صفحة Subjects؟',
    aAr: 'العداد ده بيقيس كام سؤال من النماذج الاسترشادية اتكرر حله مرتين (2x) أو ٣ مرات فأكثر (3x+) عشان نضمن الفهم الحقيقي مش مجرد فتح استطلاع أو حفظ.',
  },
  {
    id: 'faq_myself',
    tag: 'Myself',
    qAr: 'أستخدم تبويب Myself (مرآة الذات) إزاي؟',
    aAr: 'فيه ٥ أدوات: خريطة الرادار السداسية، الـ ٤ جولات، تمرين Possible Selves، خطة WOOP (لو ← هعمل)، ومقياس الثقة من ٠ لـ ١٠ + كارت إزاي بابا يساعدني.',
  },
  {
    id: 'faq_turkey',
    tag: 'Turkey',
    qAr: 'إمتى نبدأ معسكر منحة تركيا الـ ١٠ أسابيع؟',
    aAr: 'قبل ٢١ يناير التركيز الأساسي على امتحانات الإعدادية (لأن ٨٠٪ من تقييم المنحة أكاديمي!). بعد الامتحانات يوم ٢٥ يناير بيبدأ المعسكر اليومي ١٥–٢٠ دقيقة بس لحد الجاهزية التامة ٢٠ مارس.',
  },
  {
    id: 'faq_report',
    tag: 'Report',
    qAr: 'التقرير الموحّد (.txt) بيتبعت إمتى وفين؟',
    aAr: 'بيتبعت تلقائياً كملف .txt لبابا على تليجرام عند كل إنجاز + نسخة تأكيد يومية الساعة ٩ مساءً، وكمان تقدر تبعته أو تنزّله في أي وقت من تبويب Dad Brief.',
  },
];

async function computeAudioRms(blob: Blob): Promise<number> {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return 0.05;
    const ctx = new AudioCtx();
    const arr = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr.slice(0));
    const ch = decoded.getChannelData(0);
    let sumSq = 0;
    const step = Math.max(1, Math.floor(ch.length / 4000));
    let count = 0;
    for (let i = 0; i < ch.length; i += step) {
      sumSq += ch[i] * ch[i];
      count++;
    }
    await ctx.close();
    return Math.sqrt(sumSq / Math.max(1, count));
  } catch {
    return 0.05;
  }
}

export const HelpCenterModal: React.FC<Props> = ({
  open,
  onClose,
  screenLabel,
  helpLog,
  onAppendHelpEntry,
}) => {
  const [activeTab, setActiveTab] = useState<HelpTab>('chat');
  const [category, setCategory] = useState<HelpCategory>('question');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [faqQuery, setFaqQuery] = useState('');
  const [voiceState, setVoiceState] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [voiceErr, setVoiceErr] = useState<string | null>(null);
  const usedVoiceRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const filteredFaq = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (it) =>
        it.qAr.toLowerCase().includes(q) ||
        it.aAr.toLowerCase().includes(q) ||
        it.tag.toLowerCase().includes(q),
    );
  }, [faqQuery]);

  if (!open) return null;

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const toggleVoice = async () => {
    if (voiceState === 'recording') {
      stopRecording();
      return;
    }
    setVoiceErr(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceErr('الميكروفون غير مدعوم في المتصفح ده — اكتب رسالتك مباشرة.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        setVoiceState('transcribing');
        try {
          const finalMime = mimeType || recorder.mimeType || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: finalMime });
          if (blob.size < 600) {
            setVoiceErr('التسجيل قصير جداً — اضغط واتكلم أوضح.');
            setVoiceState('idle');
            return;
          }
          const rms = await computeAudioRms(blob);
          if (rms < 0.005) {
            setVoiceErr('الصوت غير واضح — قرّب شوية من الميكروفون وجرب تاني.');
            setVoiceState('idle');
            return;
          }
          const bytes = new Uint8Array(await blob.arrayBuffer());
          let bin = '';
          for (let i = 0; i < bytes.length; i += 0x8000) {
            bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          }
          const audioBase64 = btoa(bin);
          const res = await fetch(`${BACKEND_BASE_URL}/api/stt`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64,
              mimeType: finalMime,
              language: 'ar',
              promptHint: 'تطبيق سوبر آسر مذاكرة منحة تركيا صوتيات أوفلاين شكوى مقترح مساعدة',
            }),
          });
          if (!res.ok) throw new Error(`STT ${res.status}`);
          const data = (await res.json()) as { text?: string; transcript?: string };
          const transcript = (data.text || data.transcript || '').trim();
          if (!transcript) {
            setVoiceErr('ما قدرناش نلتقط كلام واضح — جرّب تاني أو اكتب.');
          } else {
            usedVoiceRef.current = true;
            setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }
        } catch {
          setVoiceErr('تعذّر تحويل الصوت الآن (تأكد من النت) — تقدر تكتب مباشرة.');
        } finally {
          setVoiceState('idle');
        }
      };

      recorder.start();
      setVoiceState('recording');
    } catch {
      setVoiceErr('اسمح للمتصفح باستخدام الميكروفون أو اكتب رسالتك مباشرة.');
      setVoiceState('idle');
    }
  };

  const handleSend = async (customText?: string) => {
    const clean = (customText ?? input).trim();
    if (!clean || sending) return;
    setSending(true);
    setVoiceErr(null);
    const viaVoice = usedVoiceRef.current;
    usedVoiceRef.current = false;
    if (!customText) setInput('');

    const history = helpLog.slice(-4).flatMap((h) => [
      { role: 'user' as const, text: h.userText },
      { role: 'assistant' as const, text: h.assistantReply },
    ]);

    let reply = '';
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 14000);
      const res = await fetch(`${BACKEND_BASE_URL}/api/help-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          screen: screenLabel,
          category,
          history,
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      const data = (await res.json().catch(() => ({}))) as { reply?: string };
      reply =
        data.reply?.trim() ||
        'تم تسجيل رسالتك بنجاح في سجل المساعدة داخل التقرير الموحّد (.txt) عشان نراجعها ونطور التطبيق.';
    } catch {
      reply =
        'أنت أوفلاين حالياً — لكن تم حفظ سؤالك/ملاحظتك في سجل المساعدة داخل التقرير الموحّد (.txt) وهتتبعت تلقائياً أول ما يرجع النت!';
    } finally {
      setSending(false);
    }

    onAppendHelpEntry({
      screen: screenLabel,
      category,
      userText: clean,
      assistantReply: reply,
      viaVoice,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-[430px] max-h-[88vh] rounded-2xl bg-[#131A22] border border-[#24303F] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#24303F] flex items-center justify-between gap-2 bg-[#0B0F14]">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-[#F5B700]" />
            <div>
              <h2 className="text-sm font-bold text-white">Help Center · Live Support</h2>
              <div className="text-[10px] text-sky-300 font-mono-tabular">Screen: {screenLabel}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopRecording();
              onClose();
            }}
            className="min-h-[38px] min-w-[38px] rounded-lg bg-[#131A22] border border-[#24303F] flex items-center justify-center text-slate-300"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Sub-Tabs (English Labels) */}
        <div className="grid grid-cols-3 gap-1.5 p-2.5 bg-[#0B0F14] border-b border-[#24303F]">
          {(
            [
              ['chat', 'Live Chat', MessageCircle],
              ['faq', 'FAQ & Guides', BookOpen],
              ['log', `Log (${helpLog.length})`, HelpCircle],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[38px] rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                activeTab === id
                  ? 'bg-[#F5B700] text-[#0B0F14] border-[#F5B700]'
                  : 'bg-[#131A22] border-[#24303F] text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* ==================== TAB 1: LIVE CHAT (TEXT + VOICE) ==================== */}
        {activeTab === 'chat' && (
          <>
            {/* Message Category Selector */}
            <div className="px-3 pt-2.5 pb-1.5 flex items-center gap-1.5 border-b border-[#24303F]">
              {(
                [
                  ['question', 'Question', HelpCircle],
                  ['bug', 'Bug / Issue', Bug],
                  ['suggestion', 'Suggestion', Lightbulb],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCategory(id)}
                  className={`flex-1 min-h-[34px] rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 ${
                    category === id
                      ? id === 'bug'
                        ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                        : id === 'suggestion'
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-[#0B0F14] border-[#24303F] text-slate-400'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Chat Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-[210px]" dir="rtl">
              {helpLog.length === 0 ? (
                <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3.5 space-y-2.5 text-xs text-slate-300">
                  <p className="font-bold text-white">أهلاً! اسألني بالكتابة أو بالصوت 🎙️</p>
                  <p className="leading-relaxed text-slate-400">
                    اسأل عن أي زرار أو شاشة، أو سجّل أي شكوى أو مقترح — وكل كلامك هنا بيتنقل تلقائياً
                    في التقرير الموحّد (.txt) عشان نطور التطبيق باستمرار!
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1" dir="ltr">
                    {[
                      'How do offline audio downloads work?',
                      'إيه وظيفة الشاشة المفتوحة دلوقتي؟',
                      'عندي مقترح لتطوير التطبيق',
                    ].map((quick) => (
                      <button
                        key={quick}
                        type="button"
                        onClick={() => void handleSend(quick)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#131A22] border border-[#24303F] text-[11px] text-sky-300 font-semibold"
                      >
                        {quick}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                helpLog.slice(-15).map((entry, idx) => (
                  <div key={`${entry.ts}-${idx}`} className="space-y-1.5">
                    <div className="rounded-xl bg-sky-500/15 border border-sky-500/35 px-3 py-2 text-xs text-white space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-sky-300" dir="ltr">
                        <span>
                          {entry.category.toUpperCase()} {entry.viaVoice ? '· Voice 🎙️' : '· Text'}
                        </span>
                        <span>{entry.time}</span>
                      </div>
                      <p className="leading-relaxed">{entry.userText}</p>
                    </div>
                    <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] px-3 py-2 text-xs text-slate-200 leading-relaxed">
                      {entry.assistantReply}
                    </div>
                  </div>
                ))
              )}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-[#F5B700]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري الرد وتسجيل الملاحظة...</span>
                </div>
              )}
            </div>

            {/* Voice Error Notice */}
            {voiceErr && (
              <div className="px-3.5 pb-1 text-[11px] text-amber-300" dir="rtl">
                {voiceErr}
              </div>
            )}

            {/* Input Bar (Native 16px keyboard + Voice Mic + Send) */}
            <div className="p-3 border-t border-[#24303F] bg-[#0B0F14] flex items-center gap-2">
              <button
                type="button"
                disabled={voiceState === 'transcribing' || sending}
                onClick={() => void toggleVoice()}
                className={`min-h-[46px] min-w-[46px] rounded-xl border flex items-center justify-center shrink-0 transition ${
                  voiceState === 'recording'
                    ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                    : 'bg-[#131A22] border-[#24303F] text-sky-300'
                }`}
                aria-label="Voice Input"
              >
                {voiceState === 'transcribing' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : voiceState === 'recording' ? (
                  <Square className="w-4 h-4 fill-current" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>

              <input
                type="text"
                dir="rtl"
                value={input}
                placeholder={
                  voiceState === 'recording'
                    ? 'بيسجل صوتك الآن... اضغط المربع للإيقاف'
                    : 'اكتب سؤالك أو شكوتك أو مقترحك...'
                }
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleSend();
                }}
                className="flex-1 min-h-[46px] rounded-xl bg-[#131A22] border border-[#24303F] focus:border-[#F5B700] focus:outline-none px-3 text-base text-white placeholder:text-slate-500"
              />

              <button
                type="button"
                disabled={!input.trim() || sending || voiceState !== 'idle'}
                onClick={() => void handleSend()}
                className="min-h-[46px] px-3.5 rounded-xl bg-[#F5B700] disabled:bg-slate-800 disabled:text-slate-500 text-[#0B0F14] font-extrabold text-xs flex items-center justify-center shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </>
        )}

        {/* ==================== TAB 2: SEARCHABLE FAQ & GUIDES ==================== */}
        {activeTab === 'faq' && (
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3" dir="rtl">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="ابحث في دليل المساعدة..."
                className="w-full min-h-[44px] rounded-xl bg-[#0B0F14] border border-[#24303F] focus:border-sky-400 focus:outline-none pr-3 pl-9 text-base text-white placeholder:text-slate-500"
              />
            </div>

            {filteredFaq.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-white">{item.qAr}</h3>
                  <span className="text-[10px] font-bold text-[#F5B700] shrink-0" dir="ltr">
                    {item.tag}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">{item.aAr}</p>
              </div>
            ))}
          </div>
        )}

        {/* ==================== TAB 3: SAVED HELP & FEEDBACK LOG ==================== */}
        {activeTab === 'log' && (
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5" dir="rtl">
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 px-3 py-2 text-[11px] text-emerald-200">
              كل سؤال أو شكوى أو مقترح هنا بيتنقل تلقائياً داخل التقرير الموحّد (.txt) عشان نطوّر التطبيق!
            </div>
            {helpLog.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">
                مفيش رسائل مساعدة مسجلة لسه — ابدأ محادثة من تبويب Live Chat.
              </p>
            ) : (
              helpLog
                .slice()
                .reverse()
                .map((h, i) => (
                  <div
                    key={`${h.ts}-${i}`}
                    className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400" dir="ltr">
                      <span className="font-bold text-amber-300">
                        [{h.category.toUpperCase()}] {h.screen}
                      </span>
                      <span>
                        {h.day} {h.time}
                      </span>
                    </div>
                    <div className="text-white font-semibold">• {h.userText}</div>
                    <div className="text-[11px] text-slate-400">↳ {h.assistantReply}</div>
                  </div>
                ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
