import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  History,
  Loader2,
  Mic,
  Pause,
  Play,
  Send,
  Square,
  Target,
  X,
} from 'lucide-react';
import type { SubjectId } from '../aser/contract';
import {
  OFFICIAL_PDF_CATALOG,
  getOfficialModelSpec,
  type AssignedDailyExam,
  type OfficialModelSpec,
} from '../aser/bootcampEngine';
import {
  BACKEND_BASE_URL,
  timeNowCairo,
  type PdfExamAttempt,
} from '../aser/hubStore';
import { LESSON_TITLES } from '../aser/lessonTitles';
import { SUBJECT_META, todayCairo } from '../aser/triage';

interface Props {
  open: boolean;
  onClose: () => void;
  initialSpec: OfficialModelSpec | null;
  assignedDailyExams: AssignedDailyExam[];
  pastExams: PdfExamAttempt[];
  onExamStarted: (spec: OfficialModelSpec) => void;
  onExamSubmitted: (attempt: PdfExamAttempt) => void;
}

interface ChatEntry {
  role: 'user' | 'assistant';
  text: string;
  time: string;
  viaVoice?: boolean;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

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

function getLessonCatalogForSubject(subjectId: SubjectId): Array<{ id: string; title: string }> {
  const prefix = `${subjectId}:`;
  return Object.entries(LESSON_TITLES)
    .filter(([k]) => k.startsWith(prefix))
    .map(([k, title]) => ({ id: k.slice(prefix.length), title }));
}

export const ExamArenaModal: React.FC<Props> = ({
  open,
  onClose,
  initialSpec,
  assignedDailyExams,
  pastExams,
  onExamStarted,
  onExamSubmitted,
}) => {
  const [modalTab, setModalTab] = useState<'arena' | 'history'>('arena');
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>(
    initialSpec?.subjectId ?? assignedDailyExams[0]?.spec.subjectId ?? 'arabic',
  );
  const [selectedModel, setSelectedModel] = useState<number>(
    initialSpec?.modelNumber ?? assignedDailyExams[0]?.spec.modelNumber ?? 1,
  );
  const [stage, setStage] = useState<'setup' | 'live' | 'result'>('setup');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [paused, setPaused] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState('');
  const [voiceState, setVoiceState] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [voiceErr, setVoiceErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmEarly, setConfirmEarly] = useState(false);
  const [resultAttempt, setResultAttempt] = useState<PdfExamAttempt | null>(null);

  const usedVoiceRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Sync initialSpec whenever modal opens cleanly
  useEffect(() => {
    if (open && stage === 'setup') {
      const target = initialSpec ?? assignedDailyExams[0]?.spec;
      if (target) {
        setSelectedSubject(target.subjectId);
        setSelectedModel(target.modelNumber);
      }
      setModalTab('arena');
      setResultAttempt(null);
      setConfirmEarly(false);
    }
  }, [open, initialSpec]);

  // Live official countdown timer
  useEffect(() => {
    if (!open || stage !== 'live' || paused) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, stage, paused]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const currentSpec = useMemo(
    () => getOfficialModelSpec(selectedSubject, selectedModel),
    [selectedSubject, selectedModel],
  );

  const officialSec = currentSpec.officialMinutes * 60;
  const remainingSec = Math.max(0, officialSec - elapsedSec);
  const userMessageCount = messages.filter((m) => m.role === 'user').length;

  if (!open) return null;

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const handleClose = () => {
    stopRecording();
    if (stage === 'result') {
      setStage('setup');
      setMessages([]);
      setElapsedSec(0);
      setResultAttempt(null);
    }
    onClose();
  };

  const handleStartExam = (overrideSpec?: OfficialModelSpec) => {
    const spec = overrideSpec ?? currentSpec;
    setSelectedSubject(spec.subjectId);
    setSelectedModel(spec.modelNumber);
    setElapsedSec(0);
    setPaused(false);
    setVoiceErr(null);
    setConfirmEarly(false);
    setResultAttempt(null);
    setMessages([
      {
        role: 'assistant',
        time: timeNowCairo(),
        text: `بدأت لجنة ${SUBJECT_META[spec.subjectId].nameAr} — نموذج ${spec.modelNumber} (${spec.bookletPages}). الزمن الرسمي: ${spec.officialMinutes} دقيقة.\nافتح الكراسة أو الـ PDF، واكتب إجاباتك هنا أو سجّلها بالصوت 🎙️ سؤال بسؤال (ولو في سؤال واقف معاك اكتب «مش عارف س كذا» بصراحة عشان نعالجه بكرة).`,
      },
    ]);
    setStage('live');
    onExamStarted(spec);
  };

  const handleAddAnswer = () => {
    const clean = input.trim();
    if (!clean) return;
    const viaVoice = usedVoiceRef.current;
    usedVoiceRef.current = false;
    setInput('');
    setVoiceErr(null);
    setConfirmEarly(false);

    const nextNum = userMessageCount + 1;
    setMessages((prev) => [
      ...prev,
      { role: 'user', text: clean, time: timeNowCairo(), viaVoice },
      ...(nextNum === 1 || nextNum % 3 === 0
        ? [
            {
              role: 'assistant' as const,
              time: timeNowCairo(),
              text: `تم تسجيل إجابة #${nextNum} ✓ — كمّل باقي أسئلة النموذج، ولما تخلص اضغط Submit Exam Paper للتصحيح الفوري.`,
            },
          ]
        : []),
    ]);
  };

  const toggleVoice = async () => {
    if (voiceState === 'recording') {
      stopRecording();
      return;
    }
    setVoiceErr(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceErr('الميكروفون غير مدعوم هنا — اكتب إجابتك بالكيبورد.');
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
            setVoiceErr('الصوت واطي شوية — قرّب من المايك وجرّب تاني.');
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
              language: selectedSubject === 'english' ? 'en' : 'ar',
              promptHint: `امتحان الشهادة الإعدادية ${SUBJECT_META[selectedSubject].nameAr} السؤال الأول الثاني الثالث الرابع الخامس مش عارف`,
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
          setVoiceErr('تعذّر تحويل الصوت الآن (تأكد من النت) — اكتب إجابتك بالكيبورد.');
        } finally {
          setVoiceState('idle');
        }
      };

      recorder.start();
      setVoiceState('recording');
    } catch {
      setVoiceErr('اسمح للمتصفح باستخدام الميكروفون أو اكتب إجابتك مباشرة.');
      setVoiceState('idle');
    }
  };

  const handleSubmitExam = async () => {
    stopRecording();
    // Flush unsent draft input if user typed something and hit Submit directly
    const finalMessages = [...messages];
    if (input.trim()) {
      finalMessages.push({
        role: 'user',
        text: input.trim(),
        time: timeNowCairo(),
        viaVoice: usedVoiceRef.current,
      });
      setInput('');
      setMessages(finalMessages);
    }

    const userCount = finalMessages.filter((m) => m.role === 'user').length;
    if (userCount < 2 && !confirmEarly) {
      setConfirmEarly(true);
      return;
    }

    setSubmitting(true);
    setPaused(true);
    const catalog = getLessonCatalogForSubject(currentSpec.subjectId);

    // Local fallback in case offline
    let attempt: PdfExamAttempt;
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 18000);
      const res = await fetch(`${BACKEND_BASE_URL}/api/exam-grade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: currentSpec.subjectId,
          subjectLabelAr: SUBJECT_META[currentSpec.subjectId].nameAr,
          modelNumber: currentSpec.modelNumber,
          bookletPages: currentSpec.bookletPages,
          officialMinutes: currentSpec.officialMinutes,
          elapsedSeconds: Math.max(10, elapsedSec),
          messages: finalMessages.map((m) => ({
            role: m.role,
            text: m.text,
            ts: m.time,
            viaVoice: m.viaVoice,
          })),
          lessonCatalog: catalog,
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        engine?: string;
        pace?: {
          paceCode: PdfExamAttempt['paceCode'];
          paceVerdictAr: string;
        };
        analysis?: {
          estimatedScorePct: number;
          strengthsAr: string[];
          weaknessesAr: string[];
          recommendedArchetypes: string[];
          coachFeedbackAr: string;
          parentSummaryAr: string;
        };
      };

      attempt = {
        id: `exam_${Date.now().toString(36)}`,
        day: todayCairo(),
        time: timeNowCairo(),
        subjectId: currentSpec.subjectId,
        modelNumber: currentSpec.modelNumber,
        bookletPages: currentSpec.bookletPages,
        officialMinutes: currentSpec.officialMinutes,
        elapsedSeconds: Math.max(10, elapsedSec),
        paceCode: data.pace?.paceCode ?? 'solid_simulation',
        paceVerdictAr: data.pace?.paceVerdictAr ?? '✅ تم تسليم ورقة الامتحان.',
        estimatedScorePct: data.analysis?.estimatedScorePct ?? 55,
        strengthsAr: data.analysis?.strengthsAr ?? ['محاولة جدية ومواجهة حقيقية لنموذج الوزارة.'],
        weaknessesAr: data.analysis?.weaknessesAr ?? ['راجع خطوات الحل الكاملة مع نموذج الإجابة.'],
        recommendedArchetypes: data.analysis?.recommendedArchetypes ?? catalog.slice(0, 2).map((c) => c.id),
        coachFeedbackAr:
          data.analysis?.coachFeedbackAr ??
          'عاش إنك دخلت الامتحان الرسمي! راجع النقاط اللي وقفت معاك وهتلاقيها مضافة تلقائياً في جولات بكرة.',
        parentSummaryAr:
          data.analysis?.parentSummaryAr ??
          `سلّم آسر امتحان ${SUBJECT_META[currentSpec.subjectId].nameAr} نموذج ${currentSpec.modelNumber} في ${Math.max(1, Math.round(elapsedSec / 60))} دقيقة.`,
        transcript: finalMessages,
        engine: data.engine ?? 'groq',
      };
    } catch {
      const mins = Math.max(1, Math.round(elapsedSec / 60));
      const isBlank = userCount < 2;
      attempt = {
        id: `exam_${Date.now().toString(36)}`,
        day: todayCairo(),
        time: timeNowCairo(),
        subjectId: currentSpec.subjectId,
        modelNumber: currentSpec.modelNumber,
        bookletPages: currentSpec.bookletPages,
        officialMinutes: currentSpec.officialMinutes,
        elapsedSeconds: Math.max(10, elapsedSec),
        paceCode: isBlank ? 'rushed_blank' : 'solid_simulation',
        paceVerdictAr: isBlank
          ? '⚠️ إنهاء مبكر جداً بدون حل كافٍ — تم الحفظ محلياً (أوفلاين).'
          : '✅ تم حفظ ورقة الامتحان محلياً (أوفلاين) وإدراجها في التقرير الموحّد.',
        estimatedScorePct: isBlank ? 15 : 65,
        strengthsAr: ['مواجهة فعلية لنموذج الوزارة الرسمي بدون تأجيل.'],
        weaknessesAr: ['تحليل الذكاء الاصطناعي لم يكن متاحاً (أوفلاين) — راجع إجاباتك مع نموذج الكراسة.'],
        recommendedArchetypes: catalog.slice(0, 2).map((c) => c.id),
        coachFeedbackAr:
          'تم حفظ امتحانك بنجاح (أوفلاين)! راجع الأسئلة اللي وقفت معاك في الكراسة وهتظهر تلقائياً في تقرير بابا الموحّد أول ما يرجع النت.',
        parentSummaryAr: `سلّم آسر امتحان ${SUBJECT_META[currentSpec.subjectId].nameAr} نموذج ${currentSpec.modelNumber} في ${mins} دقيقة (${userCount} إجابة مسجلة · أوفلاين).`,
        transcript: finalMessages,
        engine: 'offline-local',
      };
    } finally {
      setSubmitting(false);
    }

    setResultAttempt(attempt);
    setStage('result');
    onExamSubmitted(attempt);
  };

  const quickChips = ['Q1: ', 'Q2: ', 'Q3: ', 'Q4: ', 'Q5: ', 'مش عارف السؤال ده: '];

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-[430px] max-h-[92vh] rounded-2xl bg-[#131A22] border border-[#24303F] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Modal Header */}
        <div className="px-4 py-3 border-b border-[#24303F] flex items-center justify-between gap-2 bg-[#0B0F14]">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-[#F5B700] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">Official PDF Exam Arena</h2>
              <div className="text-[10px] text-amber-300 font-mono-tabular truncate">
                {stage === 'live'
                  ? `${SUBJECT_META[currentSpec.subjectId].nameEn} · Model ${currentSpec.modelNumber} (${currentSpec.bookletPages})`
                  : '2 Full Timed MOE Models / Day · Text + Voice'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[38px] min-w-[38px] rounded-lg bg-[#131A22] border border-[#24303F] flex items-center justify-center text-slate-300 shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Tabs when not mid-exam */}
        {stage !== 'live' && (
          <div className="grid grid-cols-2 gap-1.5 p-2.5 bg-[#0B0F14] border-b border-[#24303F]">
            <button
              type="button"
              onClick={() => setModalTab('arena')}
              className={`min-h-[36px] rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                modalTab === 'arena'
                  ? 'bg-[#F5B700] text-[#0B0F14] border-[#F5B700]'
                  : 'bg-[#131A22] border-[#24303F] text-slate-300'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Exam Room</span>
            </button>
            <button
              type="button"
              onClick={() => setModalTab('history')}
              className={`min-h-[36px] rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                modalTab === 'history'
                  ? 'bg-[#F5B700] text-[#0B0F14] border-[#F5B700]'
                  : 'bg-[#131A22] border-[#24303F] text-slate-300'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Past Exams ({pastExams.length})</span>
            </button>
          </div>
        )}

        {/* ==================== HISTORY TAB ==================== */}
        {modalTab === 'history' && stage !== 'live' && (
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5" dir="rtl">
            {pastExams.length === 0 ? (
              <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-5 text-center text-xs text-slate-400">
                لسه مفيش امتحانات PDF متسلّمة — ابدأ أول امتحان النهارده من تبويب Exam Room!
              </div>
            ) : (
              pastExams
                .slice()
                .reverse()
                .map((ex) => (
                  <div
                    key={ex.id}
                    className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">
                        {SUBJECT_META[ex.subjectId].nameAr} · نموذج {ex.modelNumber} ({ex.bookletPages})
                      </span>
                      <span
                        className="font-mono-tabular text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300"
                        dir="ltr"
                      >
                        ~{ex.estimatedScorePct}%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {ex.day} · {ex.time} · الزمن: {Math.max(1, Math.round(ex.elapsedSeconds / 60))} د /{' '}
                      {ex.officialMinutes} د
                    </div>
                    <div className="text-[11px] text-sky-200">{ex.paceVerdictAr}</div>
                    <div className="text-[11px] text-slate-300 leading-relaxed">{ex.parentSummaryAr}</div>
                  </div>
                ))
            )}
          </div>
        )}

        {/* ==================== SETUP STAGE ==================== */}
        {modalTab === 'arena' && stage === 'setup' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div
              className="rounded-xl bg-amber-500/10 border border-amber-500/40 p-3 text-xs text-amber-100 leading-relaxed"
              dir="rtl"
            >
              <strong className="text-[#F5B700]">تحدي اللجنة الحقيقية (امتحانين PDF يومياً):</strong> افتح
              الكراسة المطبوعة أو ملف الـ PDF على الصفحات المحددة، واكتب إجاباتك أو سجّلها بالصوت 🎙️
              سؤال بسؤال. لو في سؤال مش عارفه اكتب بصراحة «مش عارف س كذا» عشان النظام يضيف درسه تلقائياً
              في جولات بكرة!
            </div>

            {/* Today's 2 Assigned Rotating Exams */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300" dir="rtl">
                امتحانات النهارده المقررة (٢ نموذج رسمي):
              </div>
              {assignedDailyExams.map((slot) => (
                <div
                  key={slot.slot}
                  className={`rounded-xl p-3 border flex items-center justify-between gap-2 ${
                    slot.doneToday
                      ? 'bg-emerald-500/10 border-emerald-500/45'
                      : 'bg-[#0B0F14] border-[#24303F]'
                  }`}
                >
                  <div className="min-w-0" dir="rtl">
                    <div className="text-xs font-bold text-white">
                      {slot.slot}) {SUBJECT_META[slot.spec.subjectId].nameAr} — نموذج {slot.spec.modelNumber}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      الكراسة/PDF: <strong className="text-sky-300">{slot.spec.bookletPages}</strong> · الزمن:{' '}
                      {slot.spec.officialMinutes} د
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStartExam(slot.spec)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-extrabold whitespace-nowrap ${
                      slot.doneToday
                        ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                        : 'bg-[#F5B700] text-[#0B0F14]'
                    }`}
                  >
                    {slot.doneToday ? 'Done ✓ · Retake' : 'Start Exam →'}
                  </button>
                </div>
              ))}
            </div>

            {/* Custom Subject / Model Picker */}
            <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3.5 space-y-3">
              <div className="text-xs font-bold text-slate-300" dir="rtl">
                أو اختار أي مادة ونموذج من الكراسة:
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['arabic', 'math', 'science', 'english', 'social'] as SubjectId[]).map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      setSelectedSubject(sid);
                      setSelectedModel(OFFICIAL_PDF_CATALOG[sid].modelNumbers[0]);
                    }}
                    className={`min-h-[36px] rounded-lg border text-[11px] font-bold ${
                      selectedSubject === sid
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-[#131A22] border-[#24303F] text-slate-400'
                    }`}
                  >
                    {SUBJECT_META[sid].nameEn}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Official Model #</span>
                  <span className="text-sky-300 font-bold">
                    {currentSpec.bookletPages} · {currentSpec.officialMinutes} min
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {OFFICIAL_PDF_CATALOG[selectedSubject].modelNumbers.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setSelectedModel(num)}
                      className={`min-w-[36px] min-h-[34px] px-2 rounded-lg border text-xs font-mono-tabular font-bold ${
                        selectedModel === num
                          ? 'bg-[#F5B700] text-[#0B0F14] border-[#F5B700]'
                          : 'bg-[#131A22] border-[#24303F] text-slate-300'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleStartExam(currentSpec)}
                className="w-full min-h-[48px] rounded-xl bg-[#F5B700] hover:bg-amber-400 text-[#0B0F14] font-extrabold text-sm flex items-center justify-center gap-2"
              >
                <BookOpen className="w-4 h-4" />
                <span>
                  Start {SUBJECT_META[currentSpec.subjectId].nameEn} Model {currentSpec.modelNumber} →
                </span>
              </button>
            </div>
          </div>
        )}

        {/* ==================== LIVE EXAM STAGE ==================== */}
        {modalTab === 'arena' && stage === 'live' && (
          <>
            {/* Sticky Official Exam Timer Bar */}
            <div className="px-3.5 py-2.5 bg-[#0B0F14] border-b border-[#24303F] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className={`w-4 h-4 ${remainingSec < 600 ? 'text-rose-400' : 'text-[#F5B700]'}`} />
                <div>
                  <div className="font-mono-tabular text-sm font-extrabold text-white">
                    {formatClock(remainingSec)}{' '}
                    <span className="text-[10px] font-normal text-slate-400">left</span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono-tabular">
                    Elapsed: {formatClock(elapsedSec)} · Answers: {userMessageCount}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#131A22] border border-[#24303F] text-slate-200 text-[11px] font-bold flex items-center gap-1"
                >
                  {paused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-300" />}
                  <span>{paused ? 'Resume' : 'Pause'}</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmitExam()}
                  className="min-h-[34px] px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#0B0F14] text-[11px] font-extrabold flex items-center gap-1"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>Submit Paper</span>
                </button>
              </div>
            </div>

            {confirmEarly && (
              <div
                className="px-3.5 py-2 bg-amber-500/15 border-b border-amber-500/45 text-[11px] text-amber-200 flex items-center justify-between gap-2"
                dir="rtl"
              >
                <span>أنت كتبت {userMessageCount} إجابة بس — متأكد عايز تسلم الورقة دلوقتي؟</span>
                <button
                  type="button"
                  onClick={() => void handleSubmitExam()}
                  className="px-2.5 py-1 rounded bg-amber-400 text-[#0B0F14] font-extrabold text-[11px] shrink-0"
                  dir="ltr"
                >
                  Yes, Submit
                </button>
              </div>
            )}

            {/* Open Exam Sheet Chat Feed */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 min-h-[220px]" dir="rtl">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-3 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-sky-500/15 border border-sky-500/40 text-white mr-4'
                      : 'bg-[#0B0F14] border border-[#24303F] text-slate-300 ml-4'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1 text-[10px] text-slate-400">
                    <span className="font-bold">
                      {m.role === 'user' ? (m.viaVoice ? 'آسر 🎙️ (صوت)' : 'آسر (إجابة)') : 'مراقب اللجنة'}
                    </span>
                    <span className="font-mono-tabular" dir="ltr">
                      {m.time}
                    </span>
                  </div>
                  <div>{m.text}</div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Question Chips + Native Keyboard & Voice Composer */}
            <div className="p-3 bg-[#0B0F14] border-t border-[#24303F] space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {quickChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setInput((prev) => (prev ? `${prev}\n${chip}` : chip))}
                    className="px-2 py-1 rounded-md bg-[#131A22] border border-[#24303F] hover:border-[#F5B700] text-[11px] text-slate-200 font-semibold"
                  >
                    {chip.trim()}
                  </button>
                ))}
              </div>

              {voiceErr && (
                <div className="text-[11px] text-rose-300 bg-rose-950/40 border border-rose-500/35 rounded-lg px-2.5 py-1.5" dir="rtl">
                  {voiceErr}
                </div>
              )}

              <div className="flex items-end gap-1.5">
                <button
                  type="button"
                  onClick={() => void toggleVoice()}
                  disabled={voiceState === 'transcribing' || submitting}
                  className={`min-h-[46px] min-w-[46px] rounded-xl border flex items-center justify-center shrink-0 ${
                    voiceState === 'recording'
                      ? 'bg-rose-500 border-rose-400 text-white animate-pulse'
                      : 'bg-[#131A22] border-[#24303F] text-[#F5B700]'
                  }`}
                  aria-label="Voice Answer"
                >
                  {voiceState === 'transcribing' ? (
                    <Loader2 className="w-5 h-5 animate-spin text-sky-300" />
                  ) : voiceState === 'recording' ? (
                    <Square className="w-4 h-4 fill-current" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>

                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  inputMode="text"
                  rows={2}
                  dir="auto"
                  placeholder="اكتب إجابتك (مثلاً: س1 أ، س2 = 15...) أو اضغط المايك 🎙️"
                  className="flex-1 rounded-xl bg-[#131A22] border border-[#24303F] focus:border-[#F5B700] focus:outline-none px-3 py-2 text-[16px] text-white placeholder:text-slate-500 resize-none"
                />

                <button
                  type="button"
                  onClick={handleAddAnswer}
                  disabled={!input.trim() || submitting}
                  className="min-h-[46px] px-3.5 rounded-xl bg-[#F5B700] disabled:opacity-40 text-[#0B0F14] font-extrabold text-xs flex items-center justify-center shrink-0"
                  aria-label="Send Answer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}

        {/* ==================== RESULT STAGE ==================== */}
        {modalTab === 'arena' && stage === 'result' && resultAttempt && (
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5" dir="rtl">
            <div className="rounded-2xl bg-[#0B0F14] border border-[#F5B700]/45 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-bold text-white">
                  تقييم {SUBJECT_META[resultAttempt.subjectId].nameAr} · نموذج {resultAttempt.modelNumber}
                </div>
                <span
                  className="font-mono-tabular text-base font-extrabold text-[#F5B700] px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/40"
                  dir="ltr"
                >
                  ~{resultAttempt.estimatedScorePct}%
                </span>
              </div>
              <div className="text-xs text-slate-400">
                الوقت الفعلي:{' '}
                <strong className="text-white">
                  {Math.max(1, Math.round(resultAttempt.elapsedSeconds / 60))} دقيقة
                </strong>{' '}
                من {resultAttempt.officialMinutes} د · الكراسة: {resultAttempt.bookletPages}
              </div>
              <div
                className={`rounded-xl p-2.5 text-xs font-semibold ${
                  resultAttempt.paceCode === 'rushed_blank' || resultAttempt.paceCode === 'rushed_partial'
                    ? 'bg-amber-500/15 border border-amber-500/45 text-amber-200'
                    : 'bg-emerald-500/15 border border-emerald-500/45 text-emerald-200'
                }`}
              >
                {resultAttempt.paceVerdictAr}
              </div>
            </div>

            <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3.5 space-y-1.5 text-xs text-slate-200 leading-relaxed">
              <div className="font-bold text-sky-300">تقييم المدرب الذكي لآسر:</div>
              <p>{resultAttempt.coachFeedbackAr}</p>
            </div>

            <div className="rounded-xl bg-[#0B0F14] border border-emerald-500/35 p-3.5 space-y-1.5 text-xs">
              <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>نقاط القوة:</span>
              </div>
              {resultAttempt.strengthsAr.map((s, i) => (
                <div key={i} className="text-slate-200">
                  • {s}
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#0B0F14] border border-amber-500/40 p-3.5 space-y-1.5 text-xs">
              <div className="font-bold text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                <span>نقاط الضعف / الأسئلة اللي محتاجة علاج:</span>
              </div>
              {resultAttempt.weaknessesAr.map((w, i) => (
                <div key={i} className="text-slate-200">
                  • {w}
                </div>
              ))}
            </div>

            {resultAttempt.recommendedArchetypes.length > 0 && (
              <div className="rounded-xl bg-sky-500/10 border border-sky-500/40 p-3.5 space-y-1.5 text-xs">
                <div className="font-bold text-sky-300">
                  🎯 أُضيفت تلقائياً لأولوية جولات المعسكر الجاية:
                </div>
                {resultAttempt.recommendedArchetypes.map((id) => (
                  <div key={id} className="text-white font-semibold">
                    • {LESSON_TITLES[`${resultAttempt.subjectId}:${id}`] ?? id}
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handleClose}
              className="w-full min-h-[48px] rounded-xl bg-[#F5B700] text-[#0B0F14] font-extrabold text-sm"
              dir="ltr"
            >
              Done · Back to Bootcamp ✓
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
