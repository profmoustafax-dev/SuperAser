import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Flame,
  HelpCircle,
  Loader2,
  Lock,
  MessageCircle,
  RefreshCw,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Square,
  Target,
  Trash2,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { buildDropUrl, type DropEvent, type SubjectId } from './aser/contract';
import {
  DISCOVERY_QUESTIONS,
  TDV_DOCUMENTS,
  analyzeAserProfile,
} from './aser/discoveryEngine';
import {
  clearAllOfflineAudio,
  downloadAllOfflineAudio,
  inspectOfflineAudioStatus,
  loadUnifiedAudioManifest,
  type OfflineAudioProgress,
  type UnifiedAudioClip,
} from './aser/offlineAudioManager';
import { LESSON_TITLES } from './aser/lessonTitles';
import {
  EXAM_DATE,
  SUBJECT_META,
  buildAllItems,
  computeSectorSummaries,
  daysBetween,
  pickBestForSubject,
  pickNextDrop,
  todayCairo,
} from './aser/triage';
import {
  getBootcampStatus,
  getNextUnseenModelForSubject,
  pickBootcampRound,
  type OfficialModelSpec,
} from './aser/bootcampEngine';
import {
  ASER_REQUEST_CHIPS,
  ISTANBUL_INTEL_CARDS,
  appendBehavioralEvent,
  autoSyncSnapshot,
  buildFatherBrief,
  buildFullCycleAnalysisReport,
  buildSanitizedSnapshot,
  downloadTextFile,
  evaluatePivotGates,
  getTodaysDocPrompt,
  getWeeklySafeZone,
  ingestOutbox,
  loadHubState,
  makeMsgCode,
  readQuestionCoverage,
  saveHubState,
  sendReportToBackend,
  timeNowCairo,
  wipeTier2Vault,
  type AserRequestId,
  type BehavioralEventType,
  type HelpLogEntry,
  type HubState,
  type InnerMirrorState,
  type MissionFeedbackRating,
  type PdfExamAttempt,
  type TurkeyBranch,
  type TurkeyCampState,
} from './aser/hubStore';
import { ExamArenaModal } from './components/ExamArenaModal';
import { HelpCenterModal } from './components/HelpCenterModal';
import { InnerMirrorTab, type MirrorView } from './components/InnerMirrorTab';
import { TurkeyCampTab, type CampView } from './components/TurkeyCampTab';

type Tab = 'today' | 'subjects' | 'myself' | 'turkey' | 'dad';

const POST_EXAM_UNLOCK_DAY = '2027-01-22';

function getLessonTitle(subject: SubjectId, id: string): string {
  return LESSON_TITLES[`${subject}:${id}`] ?? `${SUBJECT_META[subject].nameAr}`;
}

type ScreenKey =
  | 'today'
  | 'subjects'
  | 'myself:radar'
  | 'myself:rounds'
  | 'myself:selves'
  | 'myself:woop'
  | 'myself:confidence'
  | 'turkey:lab'
  | 'turkey:rubric'
  | 'turkey:bank'
  | 'turkey:weeks'
  | 'turkey:intel'
  | 'dad';

const CONTEXT_HELP: Record<
  ScreenKey,
  { screenEn: string; titleEn: string; bullets: Array<{ label: string; color: string; text: string }> }
> = {
  today: {
    screenEn: 'Today · Bootcamp',
    titleEn: 'How to Use · Closed-Camp Bootcamp',
    bullets: [
      {
        label: '1) هدف اليوم (٨ جولات + ٢ امتحان PDF):',
        color: 'text-[#F5B700]',
        text: 'المعسكر المغلق شغّال ٧ أيام/أسبوع عشان تخلص الـ ٣٨٧ سؤال ٣ مرات قبل ١٤ يناير! كل جولة ١٢ دقيقة بس (و٣ دقايق راحة) — لا تتوقف بعد جولة واحدة.',
      },
      {
        label: '2) Official PDF Exam Arena (امتحانين/يوم):',
        color: 'text-emerald-300',
        text: 'افتح الكراسة أو الـ PDF على الصفحات المحددة واضغط Start Exam. التايمر بيشتغل بوقت اللجنة الحقيقي وتجاوب بالكتابة أو الصوت 🎙️ والنظام بيضيف نقاط ضعفك تلقائياً في جولات بكرة!',
      },
      {
        label: '3) Download All Audio + أوراق المنحة:',
        color: 'text-[#38BDF8]',
        text: 'ضغطة واحدة تنزّل الـ ١٢٩ تسجيل أوفلاين للـ ٥ مواد، وكارت يومي لمتابعة أوراق المنحة الـ ٨.',
      },
    ],
  },
  subjects: {
    screenEn: 'Subjects',
    titleEn: 'How to Use · Subjects & Counters',
    bullets: [
      {
        label: '1) عداد النماذج + التكرار (2x و 3x+):',
        color: 'text-[#F5B700]',
        text: 'تحت كل مادة ٦ أرقام حقيقية: Total · Seen · Correct · Unseen Left · 2x (أسئلة اتكررت مرتين) · 3x+ (اتكررت ٣+ مرات للتأكد من الفهم مش الحفظ).',
      },
      {
        label: '2) خريطة الحالات الأربعة:',
        color: 'text-[#38BDF8]',
        text: 'Untouched ← Touched ← Solo Pass ← Delayed 48h (لما تنجح تاني بعد يومين عشان نضمن عدم النسيان).',
      },
      {
        label: '3) Start Lesson →:',
        color: 'text-[#22C55E]',
        text: 'يفتحلك فوراً الدرس اللي عليه الدور في المادة دي.',
      },
    ],
  },
  'myself:radar': {
    screenEn: 'Myself → Profile Radar',
    titleEn: 'How to Use · Profile Radar',
    bullets: [
      {
        label: '1) خريطة الرادار السداسية:',
        color: 'text-[#F5B700]',
        text: 'تُظهر قوتك الحقيقية على ٦ محاور عملية بالنسب المئوية لتفهم نفسك من جوا بوضوح.',
      },
      {
        label: '2) Profile Fits Me ✓:',
        color: 'text-[#38BDF8]',
        text: 'اضغطها لو التحليل مطابق لشخصيتك، أو افتح Discovery لتعديل أي إجابة.',
      },
      {
        label: '3) الخطوة الجاية:',
        color: 'text-[#22C55E]',
        text: 'انتقل لـ Possible Selves و WOOP Plan لكتابة حلمك وعهدك اليومي بكلامك إنت.',
      },
    ],
  },
  'myself:rounds': {
    screenEn: 'Myself → 4 Discovery Rounds',
    titleEn: 'How to Use · Discovery Rounds',
    bullets: [
      {
        label: '1) اختار بصراحة ١٠٠٪:',
        color: 'text-[#F5B700]',
        text: 'مفيش إجابة صح وغلط — كل ما كنت صريح في الجولات الـ ٤ كل ما الخطة اتظبطت على مقاسك.',
      },
      {
        label: '2) Save Round:',
        color: 'text-[#38BDF8]',
        text: 'بعد كل جولة اضغط Save Round عشان يتحدث الرادار والتقرير السلوكي فوراً.',
      },
    ],
  },
  'myself:selves': {
    screenEn: 'Myself → Possible Selves',
    titleEn: 'How to Use · Possible Selves',
    bullets: [
      {
        label: '1) اكتب بكلامك إنت:',
        color: 'text-[#F5B700]',
        text: 'اكتب النسخة اللي عايز توصلها في ٢٠٢٨ والنسخة اللي بتخاف منها، وجملة واحدة تربط المذاكرة بحلمك.',
      },
      {
        label: '2) Save My Inner Mirror:',
        color: 'text-[#22C55E]',
        text: 'جملتك بتظهرلك كل يوم في أعلى شاشة Today كتذكير شخصي بدون أي ضغط من حد.',
      },
    ],
  },
  'myself:woop': {
    screenEn: 'Myself → WOOP If-Then Plan',
    titleEn: 'How to Use · WOOP Plan',
    bullets: [
      {
        label: '1) اختر قالب أو اكتب خطتك:',
        color: 'text-[#F5B700]',
        text: 'حدد الإشارة اليومية (IF) والعقبة المتوقعة (OBSTACLE) ورد فعلك التلقائي (THEN).',
      },
      {
        label: '2) Activate My WOOP Plan:',
        color: 'text-[#22C55E]',
        text: 'الخطة دي مثبت علمياً إنها بترفع حل الأسئلة +٦٠٪ بدون أي زنّ أو أوامر!',
      },
    ],
  },
  'myself:confidence': {
    screenEn: 'Myself → Confidence & Dad Card',
    titleEn: 'How to Use · Confidence & Dad Card',
    bullets: [
      {
        label: '1) مقياس الثقة (٠–١٠):',
        color: 'text-[#F5B700]',
        text: 'حرّك الشريط لكل مادة حسب إحساسك دلوقتي (بدون امتحان) واضغط Save Confidence Baseline.',
      },
      {
        label: '2) كارت الشراكة مع بابا:',
        color: 'text-[#38BDF8]',
        text: 'اختر بوضوح إيه اللي بيساعدك من بابا وإيه اللي بيقفّلك عشان توصله في التقرير الموحّد.',
      },
    ],
  },
  'turkey:lab': {
    screenEn: 'Turkey → Fear Lab & Plan B',
    titleEn: 'How to Use · Fear Lab & Plan B',
    bullets: [
      {
        label: '1) اضغط على أي خوف عندك:',
        color: 'text-[#F5B700]',
        text: 'هتظهرلك الحقيقة الموثقة من أدلة ٢٠٢٦–٢٠٢٧ وخطوة عملية صغيرة تحسم القلق.',
      },
      {
        label: '2) مسار الأمان Plan B:',
        color: 'text-[#22C55E]',
        text: 'شوف بدائلك القوية في مصر (STEM وWE وUWC) عشان ما تخافش أبداً من فكرة الرفض.',
      },
    ],
  },
  'turkey:rubric': {
    screenEn: 'Turkey → 5-Pillar Rubric (/10)',
    titleEn: 'How to Use · Readiness Rubric',
    bullets: [
      {
        label: '1) الهدف ≥ ٨ من ١٠:',
        color: 'text-[#F5B700]',
        text: 'المحور الأول بيتحسب أوتوماتيك من أوراقك الـ ٨، وقيّم الـ ٤ محاور الباقية مع بابا كل أسبوع.',
      },
    ],
  },
  'turkey:bank': {
    screenEn: 'Turkey → 25 Interview Q Bank',
    titleEn: 'How to Use · 25 Q Bank',
    bullets: [
      {
        label: '1) ممنوع الحفظ النصي:',
        color: 'text-[#F5B700]',
        text: 'اقرأ الهدف وعلامة الخطر وإطار التفكير، واكتب نقطتين بس بأفكارك إنت واضغط Save Note.',
      },
    ],
  },
  'turkey:weeks': {
    screenEn: 'Turkey → 10-Week Plan',
    titleEn: 'How to Use · 10-Week Camp Plan',
    bullets: [
      {
        label: '1) يبدأ ٢٥ يناير بعد الامتحانات:',
        color: 'text-[#F5B700]',
        text: '١٥–٢٠ دقيقة يومياً (الأحد–الخميس) لحد بوابة القرار ٢٠ فبراير والتقديم ٢٥ فبراير والجاهزية ٢٠ مارس.',
      },
    ],
  },
  'turkey:intel': {
    screenEn: 'Turkey → 8 Intel Cards',
    titleEn: 'How to Use · Istanbul Intel Cards',
    bullets: [
      {
        label: '1) ٨ حقائق صريحة من الطرفين:',
        color: 'text-[#F5B700]',
        text: 'كل كارت بيعرض الميزة الحقيقية + التحدي بصراحة بدون تجميل عشان قرارك يكون ١٠٠٪ مبني على وعي.',
      },
    ],
  },
  dad: {
    screenEn: 'Dad Brief & Unified .txt Log',
    titleEn: 'How to Use · Dad Brief (.txt)',
    bullets: [
      {
        label: '1) ملف واحد موحّد (.txt):',
        color: 'text-[#F5B700]',
        text: 'بيجمع ملخص اليوم + مرآة الذات + جاهزية تركيا + تغطية الأسئلة والتكرار + السجل السلوكي + سجل المساعدة والشكاوى.',
      },
      {
        label: '2) Send .txt to Telegram / Download .txt:',
        color: 'text-[#22C55E]',
        text: 'كل الأزرار تحت بتشتغل على نفس الملف الموحّد — وكمان بيتبعت تلقائياً عند الإنجاز والساعة ٩ مساءً.',
      },
    ],
  },
};

export default function App() {
  const [state, setState] = useState<HubState>(() => {
    const initial = loadHubState();
    return ingestOutbox(initial).next;
  });
  const [coverage, setCoverage] = useState(() => readQuestionCoverage());
  const [recentDrop, setRecentDrop] = useState<DropEvent | null>(null);
  const [recentFeedbackSaved, setRecentFeedbackSaved] = useState(false);
  const [tab, setTab] = useState<Tab>('today');
  const [mirrorView, setMirrorView] = useState<MirrorView>(() =>
    state.tier2.discovery.completedRounds.length >= 4 ? 'radar' : 'rounds',
  );
  const [turkeyView, setTurkeyView] = useState<CampView>('lab');
  const [activeRound, setActiveRound] = useState<1 | 2 | 3 | 4>(1);
  const [swapped, setSwapped] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpCenterOpen, setHelpCenterOpen] = useState(false);
  const [examArenaOpen, setExamArenaOpen] = useState(false);
  const [examArenaSpec, setExamArenaSpec] = useState<OfficialModelSpec | null>(null);
  const [allDocsOpen, setAllDocsOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [sendingKind, setSendingKind] = useState<'daily_brief' | 'cycle_analysis' | null>(null);
  const [audioManifest, setAudioManifest] = useState<UnifiedAudioClip[]>([]);
  const [audioStatus, setAudioStatus] = useState<OfflineAudioProgress | null>(null);
  const [audioDownloading, setAudioDownloading] = useState(false);
  const [audioDetailsOpen, setAudioDetailsOpen] = useState(false);
  const audioAbortRef = useRef<AbortController | null>(null);
  const sessionLoggedRef = useRef(false);

  const today = todayCairo();

  const dispatchAutoSync = (
    targetState: HubState,
    trigger: string,
    includeCycleAnalysis = true,
    sendInstant = true,
    keepalive = false,
  ) => {
    void autoSyncSnapshot(targetState, trigger, {
      sendInstant,
      includeCycleAnalysis,
      keepalive,
    }).then((res) => {
      if (res.ok) {
        setState((cur) => {
          const updated: HubState = {
            ...cur,
            sync: {
              ...cur.sync,
              lastSyncedRev: Math.max(cur.sync.lastSyncedRev, targetState.sync.rev),
              lastMsgCode: res.msgCode,
              lastSyncStatus: 'synced',
            },
          };
          saveHubState(updated);
          return updated;
        });
      }
    });
  };

  const stateRef = useRef(state);
  stateRef.current = state;

  // Log session open once per mount + silent cloud backup + sync outbox & offline retries
  useEffect(() => {
    if (!sessionLoggedRef.current) {
      sessionLoggedRef.current = true;
      setState((prev) => {
        const logged = appendBehavioralEvent(prev, 'SESSION_OPEN', 'Opened Super Aser Hub');
        saveHubState(logged);
        // Silent cloud backup to Upstash Redis (sendInstant=false) so 9PM cron ALWAYS has today's live .txt log!
        dispatchAutoSync(logged, 'SESSION-OPEN', true, false, false);
        return logged;
      });
    }

    const sync = () => {
      setCoverage(readQuestionCoverage());
      setState((prev) => {
        const { next, newlyIngested } = ingestOutbox(prev);
        if (newlyIngested.length > 0) {
          const latest = newlyIngested[newlyIngested.length - 1];
          const nextRev = prev.sync.rev + 1;
          const nextCode = makeMsgCode(todayCairo(), nextRev);
          const logType: BehavioralEventType =
            latest.blocksCompleted > 0 ? 'MISSION_DONE' : 'MISSION_EARLY_EXIT';
          const mins = Math.max(1, Math.round(latest.durationSec / 60));
          const withLog = appendBehavioralEvent(
            next,
            logType,
            `${latest.subjectId}:${latest.archetypeId} (${mins}m, attempts=${latest.attempts}, passes=${latest.passes}, hints=${latest.stalledCount})`,
            latest.subjectId,
          );
          const resolvedKeys = new Set(
            newlyIngested
              .filter((e) => e.blocksCompleted > 0 || e.passes >= 2)
              .map((e) => `${e.subjectId}:${e.archetypeId}`),
          );
          const remainingPriority = (withLog.bootcampPriorityQueue ?? []).filter(
            (q) => !resolvedKeys.has(`${q.subjectId}:${q.archetypeId}`),
          );
          const withRev: HubState = {
            ...withLog,
            bootcampPriorityQueue: remainingPriority,
            sync: {
              ...withLog.sync,
              rev: nextRev,
              lastMsgCode: nextCode,
              lastSyncStatus: 'pending',
            },
          };
          saveHubState(withRev);
          setRecentDrop(latest);
          setRecentFeedbackSaved(false);
          setTab('today');
          dispatchAutoSync(withRev, 'MISSION', true, true, false);
          return withRev;
        }
        if (next.sync.rev > next.sync.lastSyncedRev) {
          dispatchAutoSync(next, 'RETRY', true, true, false);
        }
        return next;
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        // Keepalive silent cloud sync whenever Aser switches app or locks phone
        dispatchAutoSync(stateRef.current, 'BACKGROUND-SYNC', true, false, true);
      } else {
        sync();
      }
    };

    sync();
    window.addEventListener('focus', sync);
    window.addEventListener('online', sync);
    window.addEventListener('hashchange', sync);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', sync);
      window.removeEventListener('online', sync);
      window.removeEventListener('hashchange', sync);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Load unified 129-clip offline audio manifest
  useEffect(() => {
    let active = true;
    void loadUnifiedAudioManifest()
      .then(async (manifest) => {
        if (!active) return;
        setAudioManifest(manifest);
        const st = await inspectOfflineAudioStatus(manifest);
        if (active) setAudioStatus(st);
      })
      .catch(() => {
        /* ignore offline */
      });
    return () => {
      active = false;
      audioAbortRef.current?.abort();
    };
  }, []);

  const updateState = (updater: (prev: HubState) => HubState) => {
    setState((prev) => {
      const next = updater(prev);
      saveHubState(next);
      return next;
    });
  };

  const logEventOnly = (type: BehavioralEventType, detail: string, subjectId?: SubjectId) => {
    updateState((s) => appendBehavioralEvent(s, type, detail, subjectId));
  };

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const handleSwitchTab = (nextTab: Tab) => {
    setTab(nextTab);
    if (nextTab !== tab) {
      logEventOnly('TAB_VISIT', nextTab);
    }
  };

  const items = useMemo(() => buildAllItems(state.lastDayByItem), [state.lastDayByItem, state.events]);
  const sectors = useMemo(() => computeSectorSummaries(items, today), [items, today]);
  const bootcamp = useMemo(() => getBootcampStatus(state, coverage, today), [state, coverage, today]);
  const primaryRec = useMemo(
    () => pickBootcampRound(state, items, bootcamp, today),
    [state, items, bootcamp, today],
  );
  const altRec = useMemo(
    () =>
      primaryRec
        ? pickBootcampRound(state, items, bootcamp, today, primaryRec.item.subject)
        : null,
    [state, items, bootcamp, today, primaryRec],
  );
  const activeRec = swapped && altRec ? altRec : primaryRec;
  const primaryDrop = primaryRec?.item ?? pickNextDrop(items, today, state.lastSubject, state.blocksBySubject);
  const altDrop = altRec?.item ?? null;
  const activeDrop = activeRec?.item ?? primaryDrop;

  const openExamArena = (spec?: OfficialModelSpec | null) => {
    setExamArenaSpec(spec ?? bootcamp.assignedDailyExams.find((e) => !e.doneToday)?.spec ?? bootcamp.assignedDailyExams[0]?.spec ?? null);
    setExamArenaOpen(true);
  };

  const handleExamStarted = (spec: OfficialModelSpec) => {
    logEventOnly(
      'EXAM_ARENA_START',
      `${spec.subjectId} Model ${spec.modelNumber} (${spec.bookletPages}, ${spec.officialMinutes}m)`,
      spec.subjectId,
    );
  };

  const handleExamSubmitted = (attempt: PdfExamAttempt) => {
    setState((prev) => {
      const nextRev = prev.sync.rev + 1;
      const mins = Math.max(1, Math.round(attempt.elapsedSeconds / 60));
      const logged = appendBehavioralEvent(
        prev,
        'EXAM_ARENA_SUBMIT',
        `${attempt.subjectId} Model ${attempt.modelNumber} (${mins}m/${attempt.officialMinutes}m, ~${attempt.estimatedScorePct}%, ${attempt.paceCode})`,
        attempt.subjectId,
      );
      const existingQueue = logged.bootcampPriorityQueue ?? [];
      const existingKeys = new Set(existingQueue.map((q) => `${q.subjectId}:${q.archetypeId}`));
      const newQueueItems = attempt.recommendedArchetypes
        .filter((archId) => !existingKeys.has(`${attempt.subjectId}:${archId}`))
        .map((archId) => ({
          subjectId: attempt.subjectId,
          archetypeId: archId,
          reason: `نقطة ضعف من امتحان ${SUBJECT_META[attempt.subjectId].nameAr} نموذج ${attempt.modelNumber}`,
          addedDay: today,
        }));

      const next: HubState = {
        ...logged,
        activeDays: Array.from(new Set([...logged.activeDays, today])).sort(),
        pdfExams: [...(logged.pdfExams ?? []), attempt].slice(-60),
        bootcampPriorityQueue: [...newQueueItems, ...existingQueue].slice(0, 12),
        sync: {
          ...logged.sync,
          rev: nextRev,
          lastMsgCode: makeMsgCode(today, nextRev),
          lastSyncStatus: 'pending',
        },
      };
      saveHubState(next);
      dispatchAutoSync(next, `EXAM-${attempt.subjectId.toUpperCase()}-M${attempt.modelNumber}`, true);
      return next;
    });
    flash('Official PDF Exam saved & synced to Dad ✓');
  };

  const safeZone = useMemo(() => getWeeklySafeZone(state.activeDays, today), [state.activeDays, today]);
  const analysis = useMemo(
    () => analyzeAserProfile(state.tier2.discovery, state.blocksBySubject),
    [state.tier2.discovery, state.blocksBySubject],
  );
  const brief = useMemo(() => buildFatherBrief(state, today, coverage), [state, today, coverage]);
  const fullAnalysisText = useMemo(
    () => buildFullCycleAnalysisReport(state, analysis, coverage, today),
    [state, analysis, coverage, today],
  );
  const docPrompt = useMemo(
    () => getTodaysDocPrompt(state.docsState, today),
    [state.docsState, today],
  );
  const activePivotGate = useMemo(() => evaluatePivotGates(state, today), [state, today]);

  const totalCoverageStats = useMemo(() => {
    const vals = Object.values(coverage);
    return {
      total: vals.reduce((a, b) => a + b.total, 0),
      seen: vals.reduce((a, b) => a + b.seen, 0),
      correct: vals.reduce((a, b) => a + b.correct, 0),
      unseenLeft: vals.reduce((a, b) => a + b.unseenLeft, 0),
      repeated2x: vals.reduce((a, b) => a + b.repeated2x, 0),
      repeated3xPlus: vals.reduce((a, b) => a + b.repeated3xPlus, 0),
    };
  }, [coverage]);

  const activeScreenKey: ScreenKey =
    tab === 'myself'
      ? (`myself:${mirrorView}` as ScreenKey)
      : tab === 'turkey'
        ? (`turkey:${turkeyView}` as ScreenKey)
        : tab;

  const handleAppendHelpEntry = (entry: Omit<HelpLogEntry, 'ts' | 'day' | 'time'>) => {
    setState((prev) => {
      const full: HelpLogEntry = {
        ...entry,
        ts: new Date().toISOString(),
        day: todayCairo(),
        time: timeNowCairo(),
      };
      const logged = appendBehavioralEvent(
        prev,
        'HELP_CHAT',
        `[${entry.category.toUpperCase()}@${entry.screen}] ${entry.userText.slice(0, 60)}`,
      );
      const shouldSyncNow = entry.category === 'bug' || entry.category === 'suggestion';
      const nextRev = shouldSyncNow ? prev.sync.rev + 1 : prev.sync.rev;
      const next: HubState = {
        ...logged,
        helpLog: [...logged.helpLog, full].slice(-80),
        sync: shouldSyncNow
          ? {
              ...logged.sync,
              rev: nextRev,
              lastMsgCode: makeMsgCode(todayCairo(), nextRev),
              lastSyncStatus: 'pending',
            }
          : logged.sync,
      };
      saveHubState(next);
      if (shouldSyncNow) {
        dispatchAutoSync(next, `HELP-${entry.category.toUpperCase()}`, true);
      }
      return next;
    });
  };

  const isPostExam = today >= POST_EXAM_UNLOCK_DAY;
  const closestExamDays = Math.max(
    0,
    Math.min(...Object.values(EXAM_DATE).map((d) => Math.max(0, daysBetween(today, d)))),
  );

  const nextIstanbulCard = useMemo(() => {
    if (state.tier2.turkeyBranch === 'C_muted') return null;
    const skipped = new Set(state.tier2.intelSkippedIds);
    const preferredOrder = analysis.recommendedIntelOrder;
    const prioritized = [
      ...preferredOrder
        .map((id) => ISTANBUL_INTEL_CARDS.find((c) => c.id === id))
        .filter((c): c is (typeof ISTANBUL_INTEL_CARDS)[number] => Boolean(c)),
      ...ISTANBUL_INTEL_CARDS.filter((c) => !preferredOrder.includes(c.id)),
    ];
    return prioritized.find((c) => !skipped.has(c.id)) ?? null;
  }, [state.tier2.turkeyBranch, state.tier2.intelSkippedIds, analysis.recommendedIntelOrder]);

  const nextIncompleteRound = useMemo<1 | 2 | 3 | 4>(() => {
    const done = new Set(state.tier2.discovery.completedRounds);
    for (const r of [1, 2, 3, 4] as const) {
      if (!done.has(r)) return r;
    }
    return 1;
  }, [state.tier2.discovery.completedRounds]);

  const launchMission = (subject: SubjectId, archetypeId: string, blockMin: 2 | 12 = 12) => {
    setState((prev) => {
      const logged = appendBehavioralEvent(
        prev,
        'MISSION_LAUNCH',
        `${subject}:${archetypeId} (${blockMin}m)`,
        subject,
      );
      saveHubState(logged);
      // Keepalive silent cloud backup BEFORE navigating away so Upstash Redis records the launch!
      dispatchAutoSync(logged, `LAUNCH-${subject.toUpperCase()}`, true, false, true);
      return logged;
    });
    const dropId = `${subject.slice(0, 2)}_${Date.now().toString(36)}`;
    const url = buildDropUrl(subject, {
      dropId,
      archetypeId,
      blockMin,
      bridge: state.ui.arabicBridgeDefault ? 'ar' : 'off',
      tone: analysis.preferredStyle,
    });
    window.location.assign(url);
  };

  const handleToggleAudioDownload = async () => {
    if (audioDownloading) {
      audioAbortRef.current?.abort();
      setAudioDownloading(false);
      flash('Audio download paused');
      return;
    }
    let manifest = audioManifest;
    if (manifest.length === 0) {
      try {
        manifest = await loadUnifiedAudioManifest();
        setAudioManifest(manifest);
      } catch {
        flash('Could not load audio list — check Wi-Fi');
        return;
      }
    }
    logEventOnly('AUDIO_DOWNLOAD', `Started offline pack (${audioStatus?.saved ?? 0}/${manifest.length})`);
    const ac = new AbortController();
    audioAbortRef.current = ac;
    setAudioDownloading(true);
    setAudioDetailsOpen(true);
    try {
      const res = await downloadAllOfflineAudio(manifest, (p) => setAudioStatus(p), ac.signal);
      setAudioStatus(res);
      if (!ac.signal.aborted) {
        if (res.failed === 0 && res.saved >= res.total) {
          flash(`All ${res.total} audio clips saved offline ✓`);
        } else if (res.failed > 0) {
          flash(`Saved ${res.saved}/${res.total} · ${res.failed} failed (tap Retry)`);
        }
      }
    } finally {
      setAudioDownloading(false);
      audioAbortRef.current = null;
    }
  };

  const handleClearOfflineAudio = async () => {
    audioAbortRef.current?.abort();
    setAudioDownloading(false);
    if (audioManifest.length > 0) {
      await clearAllOfflineAudio(audioManifest);
      const st = await inspectOfflineAudioStatus(audioManifest);
      setAudioStatus(st);
      flash('Offline audio cleared');
    }
  };

  const markDocReady = (docId: string) => {
    const title = TDV_DOCUMENTS.find((d) => d.id === docId)?.titleAr ?? docId;
    setState((prev) => {
      const nextRev = prev.sync.rev + 1;
      const logged = appendBehavioralEvent(prev, 'DOC_READY', title);
      const next: HubState = {
        ...logged,
        docsState: {
          ...logged.docsState,
          readyIds: Array.from(new Set([...logged.docsState.readyIds, docId])),
        },
        sync: {
          ...logged.sync,
          rev: nextRev,
          lastMsgCode: makeMsgCode(today, nextRev),
          lastSyncStatus: 'pending',
        },
      };
      saveHubState(next);
      dispatchAutoSync(next, 'DOC-READY', true);
      return next;
    });
    flash('Document marked Ready ✓');
  };

  const toggleDocReady = (docId: string) => {
    updateState((s) => {
      const exists = s.docsState.readyIds.includes(docId);
      const nextReady = exists
        ? s.docsState.readyIds.filter((id) => id !== docId)
        : [...s.docsState.readyIds, docId];
      return {
        ...s,
        docsState: { ...s.docsState, readyIds: nextReady },
      };
    });
  };

  const deferDocToday = (docId: string) => {
    const title = TDV_DOCUMENTS.find((d) => d.id === docId)?.titleAr ?? docId;
    updateState((s) => {
      const logged = appendBehavioralEvent(s, 'DOC_NOT_YET', title);
      return {
        ...logged,
        docsState: {
          ...logged.docsState,
          deferredToday: {
            ...logged.docsState.deferredToday,
            [today]: Array.from(new Set([...(logged.docsState.deferredToday[today] ?? []), docId])),
          },
        },
      };
    });
    flash('Noted — showing next document');
  };

  const recordMissionFeedback = (rating: MissionFeedbackRating) => {
    if (!recentDrop) return;
    setState((prev) => {
      const nextRev = prev.sync.rev + 1;
      const logged = appendBehavioralEvent(
        prev,
        'FEEDBACK_RATED',
        `${recentDrop.subjectId}:${recentDrop.archetypeId} => ${rating}`,
        recentDrop.subjectId,
      );
      const next: HubState = {
        ...logged,
        ui: {
          ...logged.ui,
          tone: rating === 'confusing' || rating === 'too_heavy' ? 'calm' : logged.ui.tone,
        },
        feedbackHistory: [
          ...logged.feedbackHistory,
          {
            day: today,
            subjectId: recentDrop.subjectId,
            archetypeId: recentDrop.archetypeId,
            rating,
          },
        ].slice(-60),
        sync: {
          ...logged.sync,
          rev: nextRev,
          lastMsgCode: makeMsgCode(today, nextRev),
          lastSyncStatus: 'pending',
        },
      };
      saveHubState(next);
      dispatchAutoSync(next, `FEEDBACK-${rating.toUpperCase()}`, true);
      return next;
    });
    setRecentFeedbackSaved(true);
    flash('Feedback saved · Plan updated');
  };

  const toggleDiscoveryOption = (questionId: string, optionId: string, multiSelect?: number) => {
    updateState((s) => {
      const prev = s.tier2.discovery.answers[questionId] ?? [];
      let nextArr: string[];
      if (multiSelect && multiSelect > 1) {
        if (prev.includes(optionId)) nextArr = prev.filter((id) => id !== optionId);
        else if (prev.length >= multiSelect) nextArr = [...prev.slice(1), optionId];
        else nextArr = [...prev, optionId];
      } else {
        nextArr = [optionId];
      }
      return {
        ...s,
        tier2: {
          ...s.tier2,
          discovery: {
            ...s.tier2.discovery,
            answers: { ...s.tier2.discovery.answers, [questionId]: nextArr },
          },
        },
      };
    });
  };

  const saveDiscoveryRound = (round: 1 | 2 | 3 | 4) => {
    const rQuestions = DISCOVERY_QUESTIONS.filter((q) => q.round === round);
    const ans = state.tier2.discovery.answers;
    const allAnswered = rQuestions.every((q) => {
      if (q.allowCustomText && state.tier2.discovery.customGoalText?.trim()) return true;
      return (ans[q.id]?.length ?? 0) > 0;
    });
    if (!allAnswered) {
      flash('Answer all questions in this round first');
      return;
    }

    setState((prev) => {
      const nextCompleted = Array.from(new Set([...prev.tier2.discovery.completedRounds, round])).sort();
      let nextTurkey = prev.tier2.turkeyBranch;
      if (round === 4) {
        const stance = (prev.tier2.discovery.answers.r4_stance ?? [])[0] as TurkeyBranch | undefined;
        if (stance === 'A_curious' || stance === 'B_ambivalent' || stance === 'C_muted') {
          nextTurkey = stance;
        }
      }
      let nextTone = prev.ui.tone;
      if (round === 2) {
        const style = (prev.tier2.discovery.answers.r2_style ?? [])[0];
        nextTone = style === 'step_by_step' ? 'calm' : 'direct';
      }
      const nextRev = prev.sync.rev + 1;
      const logged = appendBehavioralEvent(prev, 'DISCOVERY_SAVED', `Completed Round ${round}/4`);
      const next: HubState = {
        ...logged,
        ui: { ...logged.ui, tone: nextTone },
        sync: {
          ...logged.sync,
          rev: nextRev,
          lastMsgCode: makeMsgCode(today, nextRev),
          lastSyncStatus: 'pending',
        },
        tier2: {
          ...logged.tier2,
          turkeyBranch: nextTurkey,
          discovery: { ...logged.tier2.discovery, completedRounds: nextCompleted },
        },
      };
      saveHubState(next);
      dispatchAutoSync(next, `DISCOVER-R${round}`, true);
      return next;
    });

    if (round < 4) {
      setActiveRound((round + 1) as 1 | 2 | 3 | 4);
      flash(`Round ${round} saved! Next: Round ${round + 1}`);
    } else {
      flash('All 4 Discovery Rounds saved! Adaptive plan live');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveInnerMirror = (
    nextMirror: InnerMirrorState,
    logType: BehavioralEventType,
    logDetail: string,
    triggerSync: boolean,
  ) => {
    setState((prev) => {
      const logged = appendBehavioralEvent(prev, logType, logDetail);
      const nextRev = triggerSync ? prev.sync.rev + 1 : prev.sync.rev;
      const next: HubState = {
        ...logged,
        innerMirror: nextMirror,
        sync: triggerSync
          ? {
              ...logged.sync,
              rev: nextRev,
              lastMsgCode: makeMsgCode(today, nextRev),
              lastSyncStatus: 'pending',
            }
          : logged.sync,
      };
      saveHubState(next);
      if (triggerSync) dispatchAutoSync(next, 'INNER-MIRROR', true);
      return next;
    });
  };

  const handleUpdateTurkeyCamp = (
    nextCamp: TurkeyCampState,
    logType: BehavioralEventType,
    logDetail: string,
    triggerSync: boolean,
  ) => {
    setState((prev) => {
      const logged = appendBehavioralEvent(prev, logType, logDetail);
      const nextRev = triggerSync ? prev.sync.rev + 1 : prev.sync.rev;
      const next: HubState = {
        ...logged,
        turkeyCamp: nextCamp,
        sync: triggerSync
          ? {
              ...logged.sync,
              rev: nextRev,
              lastMsgCode: makeMsgCode(today, nextRev),
              lastSyncStatus: 'pending',
            }
          : logged.sync,
      };
      saveHubState(next);
      if (triggerSync) dispatchAutoSync(next, 'TURKEY-CAMP', true);
      return next;
    });
  };

  const handleTelegramSend = async (kind: 'daily_brief' | 'cycle_analysis', text: string) => {
    setSendingKind(kind);
    const nextRev = Math.max(1, state.sync.rev + 1);
    const manualCode = makeMsgCode(today, nextRev);
    const res = await sendReportToBackend(
      kind,
      text,
      {
        day: today,
        rev: nextRev,
        totalSeen: totalCoverageStats.seen,
        totalQuestions: totalCoverageStats.total,
        totalCorrect: totalCoverageStats.correct,
        todayRoundsDone: bootcamp.todayRoundsDone,
        todayRoundsTarget: bootcamp.todayRoundsTarget,
        todayExamsDone: bootcamp.todayExamsDone,
        todayExamsTarget: bootcamp.todayExamsTarget,
        docsReady: state.docsState.readyIds.length,
        docsTotal: TDV_DOCUMENTS.length,
        discoveryRounds: state.tier2.discovery.completedRounds.length,
      },
      manualCode,
      kind === 'cycle_analysis' ? brief.plainText : undefined,
    );
    setSendingKind(null);
    if (res.ok) {
      updateState((s) => ({
        ...s,
        briefSentDays: Array.from(new Set([...s.briefSentDays, today])),
        sync: {
          rev: nextRev,
          lastSyncedRev: nextRev,
          lastMsgCode: res.msgCode || manualCode,
          lastSyncStatus: 'synced',
        },
      }));
      flash(
        kind === 'daily_brief'
          ? `Sent via Telegram (${res.msgCode || manualCode}) ✓`
          : `Detailed Log & Analysis sent (${res.msgCode || manualCode}) ✓`,
      );
    } else if (res.reason === 'TELEGRAM_NOT_CONFIGURED') {
      flash('Telegram Bot not linked on Vercel yet — use WhatsApp or Copy');
    } else {
      flash('Could not reach server — use WhatsApp or Copy');
    }
  };

  // Reusable 1-Tap Unified Offline Audio Manager Card
  const renderOfflineAudioCard = () => {
    const total = audioStatus?.total ?? 129;
    const saved = audioStatus?.saved ?? 0;
    const failed = audioStatus?.failed ?? 0;
    const pct = total > 0 ? Math.round((saved / total) * 100) : 0;
    const allReady = total > 0 && saved >= total;

    return (
      <section className="rounded-2xl bg-[#131A22] border border-sky-500/35 p-4 space-y-3" dir="rtl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sky-300">
            <Volume2 className="w-4 h-4 shrink-0" />
            <span className="text-xs font-bold">تنزيل كل الشرح الصوتي للأوفلاين (٥ مواد)</span>
          </div>
          <span
            className="font-mono-tabular text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#0B0F14] border border-[#24303F] text-sky-300"
            dir="ltr"
          >
            {saved} / {total} ({pct}%)
          </span>
        </div>

        <div className="h-2.5 w-full rounded-full bg-[#0B0F14] overflow-hidden border border-[#24303F]">
          <div
            className={`h-full transition-all duration-300 ${
              allReady ? 'bg-emerald-400' : audioDownloading ? 'bg-[#F5B700]' : 'bg-sky-400'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>

        {audioDownloading && audioStatus?.currentLabel && (
          <div className="text-[11px] text-amber-300 truncate">
            جاري التنزيل الآن: {audioStatus.currentLabel}
          </div>
        )}

        {!audioDownloading && failed > 0 && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/40 px-3 py-2 text-[11px] text-amber-200 space-y-1">
            <div>تعذّر تنزيل {failed} تسجيل بسبب الشبكة — اضغط Retry Failed لاستكمالهم فقط.</div>
          </div>
        )}

        <div className="flex items-center gap-2" dir="ltr">
          <button
            type="button"
            onClick={() => void handleToggleAudioDownload()}
            className={`flex-1 min-h-[44px] px-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 transition ${
              audioDownloading
                ? 'bg-amber-500/20 border border-amber-400 text-amber-200'
                : allReady
                  ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                  : 'bg-sky-500 hover:bg-sky-400 text-[#0B0F14]'
            }`}
          >
            {audioDownloading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <Square className="w-3 h-3 fill-current" />
                <span>Pause ({saved}/{total})</span>
              </>
            ) : allReady ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>All {total} Ready Offline ✓</span>
              </>
            ) : failed > 0 ? (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>Retry Failed ({failed})</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>{saved > 0 ? `Resume Download (${saved}/${total})` : 'Download All Audio'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setAudioDetailsOpen((v) => !v)}
            className="min-h-[44px] px-3 rounded-xl bg-[#0B0F14] border border-[#24303F] text-slate-300 text-xs font-bold inline-flex items-center gap-1"
          >
            <span>Status</span>
            {audioDetailsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {audioDetailsOpen && audioStatus && (
          <div className="space-y-2 border-t border-[#24303F] pt-3">
            <div className="grid grid-cols-1 gap-1.5">
              {(['math', 'science', 'arabic', 'english', 'social'] as SubjectId[]).map((sid) => {
                const sub = audioStatus.bySubject[sid];
                const subPct = sub.total > 0 ? Math.round((sub.saved / sub.total) * 100) : 0;
                return (
                  <div
                    key={sid}
                    className="rounded-lg bg-[#0B0F14] border border-[#24303F] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold text-slate-200">{SUBJECT_META[sid].nameAr}</span>
                    <span
                      className={
                        sub.saved >= sub.total && sub.total > 0
                          ? 'text-emerald-400 font-bold font-mono-tabular'
                          : 'text-sky-300 font-bold font-mono-tabular'
                      }
                      dir="ltr"
                    >
                      {sub.saved}/{sub.total} ({subPct}%)
                    </span>
                  </div>
                );
              })}
            </div>
            {saved > 0 && !audioDownloading && (
              <button
                type="button"
                onClick={() => void handleClearOfflineAudio()}
                className="w-full min-h-[36px] rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 text-[11px] font-bold flex items-center justify-center gap-1.5"
                dir="ltr"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Cached Audio</span>
              </button>
            )}
          </div>
        )}
      </section>
    );
  };

  // Reusable Rotating Daily Scholarship Document Check Card
  const renderDailyDocCard = () => {
    if (state.tier2.turkeyBranch === 'C_muted') return null;

    if (docPrompt.allDone) {
      return (
        <section
          className="rounded-2xl bg-[#131A22] border border-emerald-500/40 p-4 flex items-center justify-between gap-2"
          dir="rtl"
        >
          <div className="flex items-center gap-2 text-emerald-300">
            <FileCheck2 className="w-5 h-5 shrink-0" />
            <div>
              <div className="text-xs font-bold">كل أوراق منحة تركيا جاهزة (8/8 ✓)</div>
              <div className="text-[11px] text-slate-400">ملف التقديم مكتمل وجاهز لفتح البوابة.</div>
            </div>
          </div>
          <span className="text-xs font-bold text-emerald-400 font-mono-tabular shrink-0">8/8</span>
        </section>
      );
    }

    if (docPrompt.deferredAllToday || !docPrompt.doc) {
      return (
        <section
          className="rounded-2xl bg-[#131A22]/85 border border-[#24303F] p-3.5 flex items-center justify-between gap-2"
          dir="rtl"
        >
          <div className="flex items-center gap-2 text-slate-300 text-xs">
            <FileCheck2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span>
              أوراق المنحة الجاهزة: <strong className="text-sky-300">{docPrompt.readyCount} من 8</strong> ·
              هنسألك على الوثيقة الجاية بكرة.
            </span>
          </div>
        </section>
      );
    }

    const doc = docPrompt.doc;
    return (
      <section className="rounded-2xl bg-[#131A22] border border-sky-500/35 p-4 space-y-3" dir="rtl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sky-300">
            <FileCheck2 className="w-4 h-4 shrink-0" />
            <span className="text-xs font-bold">سؤال اليوم · مستندات المنحة التركية</span>
          </div>
          <span className="font-mono-tabular text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#0B0F14] border border-[#24303F] text-sky-300">
            {docPrompt.readyCount}/{docPrompt.totalCount} Ready
          </span>
        </div>

        <div className="space-y-1">
          <p className="text-xs text-slate-400">هل المستند ده جهز خلاص؟</p>
          <h3 className="text-sm font-bold text-white leading-snug">{doc.titleAr}</h3>
          <p className="text-[11px] text-slate-400 leading-relaxed">{doc.detailAr}</p>
        </div>

        <div className="grid grid-cols-2 gap-2" dir="ltr">
          <button
            type="button"
            onClick={() => markDocReady(doc.id)}
            className="min-h-[42px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B0F14] font-extrabold text-xs"
          >
            Ready ✓
          </button>
          <button
            type="button"
            onClick={() => deferDocToday(doc.id)}
            className="min-h-[42px] rounded-xl bg-[#0B0F14] border border-[#24303F] text-slate-200 font-bold text-xs"
          >
            Not Yet
          </button>
        </div>
      </section>
    );
  };

  // ==================== WELCOME SCREEN ====================
  if (!state.onboarded) {
    return (
      <div className="min-h-screen bg-[#0B0F14] text-slate-100 tactical-grid px-4 py-6 pb-[calc(24px+env(safe-area-inset-bottom))]">
        <div className="max-w-[430px] mx-auto space-y-4">
          <div className="flex items-center justify-between border-b border-[#24303F] pb-3">
            <div className="flex items-center gap-2">
              <Crosshair className="w-5 h-5 text-[#F5B700]" />
              <span className="font-mono-tabular text-sm font-bold tracking-wider text-white">
                SUPER ASER
              </span>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#131A22] border border-[#24303F] text-emerald-400">
              v2.0 Adaptive Hub
            </span>
          </div>

          <section className="rounded-2xl bg-[#131A22] border border-[#24303F] p-5 space-y-3" dir="rtl">
            <h1 className="text-xl font-bold text-white">أهلاً يا آسر — مرآتك وخطتك لمستقبلك</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              ده مركزك الشخصي عشان <strong className="text-[#F5B700]">تكتشف ميولك وتحدد هدفك</strong>،
              وتخلّص الشهادة الإعدادية بأذكى مجهود، وتجهّز لمنحة تركيا ٢٠٢٧ بهدوء وبقرارك:
            </p>
            <div className="grid grid-cols-1 gap-2 pt-1 text-xs text-slate-200">
              <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] px-3 py-2.5">
                <strong className="text-[#F5B700]">1) Myself:</strong> مرآة ميولك السداسية + تمرين
                النسخة القادمة منك + خطة التنفيذ السريعة WOOP.
              </div>
              <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] px-3 py-2.5">
                <strong className="text-[#38BDF8]">2) Bootcamp (Today &amp; Subjects):</strong> معسكر
                الامتياز (٨ جولات × ١٢ دقيقة + ٢ امتحان PDF رسمي بوقت اللجنة يومياً) لتغطية ٣٨٧ سؤال
                ٣ مرات قبل ١٤ يناير + كل الصوتيات أوفلاين.
              </div>
              <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] px-3 py-2.5">
                <strong className="text-[#22C55E]">3) Turkey 2027:</strong> حسم مخاوفك بالحقائق + خطة
                أمان Plan B + ٢٥ سؤال مقابلة + خطة الـ ١٠ أسابيع.
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-2" dir="rtl">
            <div className="flex items-center gap-2 text-[#38BDF8]">
              <Lock className="w-4 h-4 shrink-0" />
              <h2 className="text-sm font-bold">شراكة شفافة ١٠٠٪ مع بابا</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              التطبيق بيرصد تفاعلاتك وإنجازك ويرسل التقرير السلوكي لبابا تلقائياً بكود خاص لكل رسالة
              عشان يساعدك تحقق أهدافك بدون زنّ أو ضغط.
            </p>
          </section>

          <button
            type="button"
            onClick={() => {
              updateState((s) => ({ ...s, onboarded: true }));
              setTab('myself');
            }}
            className="w-full min-h-[54px] rounded-xl bg-[#F5B700] hover:bg-amber-400 text-[#0B0F14] font-extrabold text-base shadow-lg shadow-amber-500/15"
          >
            Open My Inner Mirror →
          </button>
          <button
            type="button"
            onClick={() => updateState((s) => ({ ...s, onboarded: true }))}
            className="w-full min-h-[44px] rounded-xl bg-[#131A22] border border-[#24303F] text-slate-300 font-semibold text-xs"
          >
            Enter Closed-Camp Bootcamp →
          </button>
        </div>
      </div>
    );
  }

  const activeHelp = CONTEXT_HELP[activeScreenKey];

  // ==================== MAIN 5-TAB ADAPTIVE HUB ====================
  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 tactical-grid flex flex-col">
      {/* Top Bar: Brand + Days + How to Use? + Help Center */}
      <header className="sticky top-0 z-30 bg-[#0B0F14]/95 backdrop-blur border-b border-[#24303F] px-3 py-2.5">
        <div className="max-w-[430px] mx-auto flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <Crosshair className="w-4 h-4 text-[#F5B700] shrink-0" />
            <span className="font-mono-tabular text-[11px] font-bold tracking-wider text-white truncate">
              SUPER ASER
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-[#131A22] border border-[#24303F] text-amber-300 font-mono-tabular">
              {closestExamDays}d
            </span>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="min-h-[34px] px-2 rounded-lg bg-[#131A22] border border-[#24303F] text-sky-300 text-[11px] font-semibold flex items-center gap-1"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>How to Use?</span>
            </button>
            <button
              type="button"
              onClick={() => setHelpCenterOpen(true)}
              className="min-h-[34px] px-2.5 rounded-lg bg-[#F5B700] text-[#0B0F14] text-[11px] font-extrabold flex items-center gap-1"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Help</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full Help Center Modal (Live Text + Voice Chat + FAQ + Help Log) */}
      <HelpCenterModal
        open={helpCenterOpen}
        onClose={() => setHelpCenterOpen(false)}
        screenLabel={activeHelp.screenEn}
        helpLog={state.helpLog}
        onAppendHelpEntry={handleAppendHelpEntry}
      />

      {/* Live Official PDF Exam Arena Modal (Timed MOE Booklet + Text & Voice Chat) */}
      <ExamArenaModal
        open={examArenaOpen}
        onClose={() => setExamArenaOpen(false)}
        initialSpec={examArenaSpec}
        assignedDailyExams={bootcamp.assignedDailyExams}
        pastExams={state.pdfExams ?? []}
        onExamStarted={handleExamStarted}
        onExamSubmitted={handleExamSubmitted}
      />

      {/* Context-Aware How to Use? Modal (Adapts to ALL 13 sub-screens!) */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-[400px] rounded-2xl bg-[#131A22] border border-[#24303F] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-sky-300">
                  Current Screen: {activeHelp.screenEn}
                </span>
                <h2 className="text-base font-bold text-white">{activeHelp.titleEn}</h2>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-lg bg-[#0B0F14] border border-[#24303F] flex items-center justify-center text-slate-300 shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-slate-200 leading-relaxed" dir="rtl">
              {activeHelp.bullets.map((b) => (
                <p key={b.label}>
                  <strong className={b.color}>{b.label}</strong> {b.text}
                </p>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setHelpOpen(false);
                  setHelpCenterOpen(true);
                }}
                className="min-h-[44px] rounded-xl bg-[#0B0F14] border border-sky-500/50 text-sky-300 font-bold text-xs"
              >
                Open Live Help Chat
              </button>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="min-h-[44px] rounded-xl bg-[#F5B700] text-[#0B0F14] font-bold text-sm"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#131A22] border border-[#22C55E] text-emerald-300 text-xs font-semibold px-4 py-2 rounded-full shadow-xl whitespace-nowrap">
          {toast}
        </div>
      )}

      <main className="flex-1 px-4 pt-4 pb-[calc(92px+env(safe-area-inset-bottom))]">
        <div className="max-w-[430px] mx-auto space-y-4">
          {/* ==================== TAB 1: TODAY ==================== */}
          {tab === 'today' && (
            <>
              {/* Personalized Goal + WOOP Personal Contract Banner */}
              <section
                className="rounded-2xl bg-[#131A22] border border-[#F5B700]/35 p-4 space-y-2.5"
                dir="rtl"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[#F5B700]">
                    <Target className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-bold">
                      {analysis.isComplete
                        ? 'بوصلة هدفك اليوم'
                        : `اكتشف ميولك (${analysis.completedRoundsCount}/4)`}
                    </span>
                  </div>
                  {!analysis.isComplete ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRound(nextIncompleteRound);
                        handleSwitchTab('myself');
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-[#F5B700] text-[#0B0F14] text-xs font-extrabold whitespace-nowrap"
                    >
                      Start Round {nextIncompleteRound} →
                    </button>
                  ) : !state.innerMirror.woopThenAr ? (
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('myself')}
                      className="min-h-[32px] px-2.5 rounded-lg bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 text-[11px] font-bold whitespace-nowrap"
                    >
                      Build WOOP Plan →
                    </button>
                  ) : null}
                </div>
                <p className="text-xs font-bold text-white leading-relaxed">
                  {state.innerMirror.selfUtilityBridgeAr || analysis.personalizedGoalBannerAr}
                </p>
                {state.innerMirror.woopIfAr && state.innerMirror.woopThenAr ? (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 px-3 py-2 text-[11px] text-emerald-200 leading-relaxed">
                    <strong>عهدي النهارده (WOOP):</strong> لو ({state.innerMirror.woopIfAr}) ← هعمل (
                    {state.innerMirror.woopThenAr})
                  </div>
                ) : (
                  analysis.completedRoundsCount > 0 && (
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {analysis.recommendedStudyPitchAr}
                    </p>
                  )
                )}
              </section>

              {/* Living Adaptive Pivot Gate Member-Check (Day 3 / Day 7 / Day 14) */}
              {activePivotGate && (
                <section
                  className="rounded-2xl bg-[#131A22] border border-sky-400/55 p-4 space-y-2.5"
                  dir="rtl"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-sky-300" dir="ltr">
                      {activePivotGate.gateLabel}
                    </span>
                    <span className="text-[10px] text-slate-400">تكييف تلقائي بموافقتك</span>
                  </div>
                  <h3 className="text-sm font-bold text-white">{activePivotGate.titleAr}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{activePivotGate.reasonAr}</p>
                  <div className="grid grid-cols-2 gap-2" dir="ltr">
                    <button
                      type="button"
                      onClick={() => {
                        updateState((s) => ({
                          ...s,
                          ui: {
                            ...s.ui,
                            defaultBlockMin:
                              activePivotGate.applyKey === 'default_2min' ? 2 : s.ui.defaultBlockMin,
                            tone: activePivotGate.applyKey === 'calm_tone' ? 'calm' : s.ui.tone,
                          },
                          dismissedGateIds: [...s.dismissedGateIds, activePivotGate.id],
                        }));
                        flash('Adaptive rule applied ✓');
                      }}
                      className="min-h-[40px] rounded-xl bg-sky-500 text-[#0B0F14] font-extrabold text-xs"
                    >
                      {activePivotGate.actionLabelEn}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateState((s) => ({
                          ...s,
                          dismissedGateIds: [...s.dismissedGateIds, activePivotGate.id],
                        }))
                      }
                      className="min-h-[40px] rounded-xl bg-[#0B0F14] border border-[#24303F] text-slate-300 font-bold text-xs"
                    >
                      Not Now
                    </button>
                  </div>
                </section>
              )}

              {/* CLOSED-CAMP DISTINCTION BOOTCAMP COMMAND HUD (7/7 · 8 Rounds + 2 Official PDF Exams) */}
              <section
                className="rounded-2xl bg-[#131A22] border border-[#F5B700]/50 p-4 space-y-3"
                dir="rtl"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[#F5B700]">
                    <Flame className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-extrabold">المعسكر المغلق لطريق الامتياز (٧/٧)</span>
                  </div>
                  <span
                    className="font-mono-tabular text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-200"
                    dir="ltr"
                  >
                    {bootcamp.phaseLabelEn} · D{bootcamp.dayInPhase}/{bootcamp.totalPhaseDays}
                  </span>
                </div>

                <div className="text-[11px] text-slate-300 leading-relaxed">
                  {bootcamp.phaseTitleAr} · باقي{' '}
                  <strong className="text-amber-300">{bootcamp.daysUntilExams} يوم</strong> على ١٤ يناير
                </div>

                {/* Progress Bar 1: Today's 8 Study Rounds */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">جولات المذاكرة اليوم (١٢ د/جولة)</span>
                    <span
                      className={`font-mono-tabular font-extrabold ${
                        bootcamp.todayRoundsDone >= bootcamp.todayRoundsTarget
                          ? 'text-emerald-400'
                          : 'text-[#F5B700]'
                      }`}
                      dir="ltr"
                    >
                      {bootcamp.todayRoundsDone} / {bootcamp.todayRoundsTarget} Rounds
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#0B0F14] overflow-hidden border border-[#24303F]">
                    <div
                      className={`h-full transition-all duration-300 ${
                        bootcamp.todayRoundsDone >= bootcamp.todayRoundsTarget
                          ? 'bg-emerald-400'
                          : 'bg-[#F5B700]'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.round((bootcamp.todayRoundsDone / Math.max(1, bootcamp.todayRoundsTarget)) * 100))}%`,
                      }}
                    />
                  </div>
                  {/* Per-Subject Daily Quota Pills */}
                  <div className="flex flex-wrap gap-1.5 pt-0.5" dir="ltr">
                    {bootcamp.todaySubjectQuotas.map((q) => {
                      const hit = q.done >= q.target;
                      return (
                        <span
                          key={q.subjectId}
                          className={`text-[10px] font-mono-tabular font-bold px-2 py-0.5 rounded-md border ${
                            hit
                              ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                              : 'bg-[#0B0F14] border-[#24303F] text-slate-300'
                          }`}
                        >
                          {SUBJECT_META[q.subjectId].nameEn.split(' ')[0]} {q.done}/{q.target}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Progress Bar 2: Today's 2 Official Timed PDF Exams */}
                <div className="space-y-2 border-t border-[#24303F] pt-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">امتحانات الـ PDF الرسمية بوقت اللجنة</span>
                    <span
                      className={`font-mono-tabular font-extrabold ${
                        bootcamp.todayExamsDone >= bootcamp.todayExamsTarget
                          ? 'text-emerald-400'
                          : 'text-sky-300'
                      }`}
                      dir="ltr"
                    >
                      {bootcamp.todayExamsDone} / {bootcamp.todayExamsTarget} Exams
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {bootcamp.assignedDailyExams.map((slot) => (
                      <div
                        key={slot.slot}
                        className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 ${
                          slot.doneToday
                            ? 'bg-emerald-500/10 border-emerald-500/40'
                            : 'bg-[#0B0F14] border-sky-500/35'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            امتحان {slot.slot}: {SUBJECT_META[slot.spec.subjectId].nameAr} · نموذج{' '}
                            {slot.spec.modelNumber}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            الكراسة/PDF: <strong className="text-sky-300">{slot.spec.bookletPages}</strong> ·{' '}
                            {slot.spec.officialMinutes} دقيقة
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openExamArena(slot.spec)}
                          className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-extrabold shrink-0 ${
                            slot.doneToday
                              ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                              : 'bg-sky-500 hover:bg-sky-400 text-[#0B0F14]'
                          }`}
                          dir="ltr"
                        >
                          {slot.doneToday ? 'Done ✓' : 'Open Exam →'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Adaptive Catch-Up Alert */}
                {bootcamp.isCatchUpActive && bootcamp.catchUpNoteAr && (
                  <div className="rounded-xl bg-amber-500/15 border border-amber-500/45 px-3 py-2 text-[11px] text-amber-200 leading-relaxed">
                    ⚡ {bootcamp.catchUpNoteAr}
                  </div>
                )}

                {/* Triple-Pass Mastery Strip (1x / 2x / 3x+ across 387 MOE Questions) + 7/7 Week Pips */}
                <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] px-3 py-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="text-sky-300">١× مسح: {bootcamp.phase1Pct}%</span>
                    <span className="text-purple-300">٢× تثبيت: {bootcamp.phase2Pct}%</span>
                    <span className="text-emerald-300">٣× امتياز: {bootcamp.phase3Pct}%</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                    <span>
                      الأسبوع: <strong className="text-[#22C55E]">{safeZone.activeCount}/7</strong> ·{' '}
                      {bootcamp.totalSeen}/{bootcamp.totalQuestions} سؤال
                    </span>
                    <div className="flex items-center gap-1" dir="ltr">
                      {safeZone.last7.map((d) => (
                        <span
                          key={d.day}
                          className={`w-2.5 h-2.5 rounded-sm border ${
                            d.active
                              ? 'bg-[#22C55E] border-[#22C55E]'
                              : d.isToday
                                ? 'bg-transparent border-[#F5B700]'
                                : 'bg-[#0B0F14] border-[#24303F]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              {/* Victory Banner + 5-Second Post-Mission Feedback (Never Misleading "Done for Today"!) */}
              {recentDrop && (
                <section
                  className="rounded-2xl bg-[#131A22] border border-[#22C55E]/70 p-4 space-y-3"
                  dir="rtl"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[#22C55E]">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <span className="text-sm font-bold">
                        {bootcamp.isDailyBootcampCleared
                          ? 'بطل! خلّصت معسكر النهارده كامل (٨ جولات + ٢ امتحان) 🏆'
                          : recentDrop.blocksCompleted > 0
                            ? `عاش! جولة ${bootcamp.todayRoundsDone}/${bootcamp.todayRoundsTarget} اتسجّلت — خد ٣ د راحة وكمّل!`
                            : 'تم حفظ تقدمك في الجولة'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRecentDrop(null)}
                      className="text-xs font-semibold text-slate-400 px-2 py-1"
                    >
                      Close
                    </button>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    الدرس: <strong>{getLessonTitle(recentDrop.subjectId, recentDrop.archetypeId)}</strong>
                    {!bootcamp.isDailyBootcampCleared && (
                      <span className="block text-[11px] text-amber-300 mt-1">
                        المتبقي اليوم: {Math.max(0, bootcamp.todayRoundsTarget - bootcamp.todayRoundsDone)}{' '}
                        جولة + {Math.max(0, bootcamp.todayExamsTarget - bootcamp.todayExamsDone)} امتحان PDF.
                      </span>
                    )}
                  </p>
                  {!recentFeedbackSaved ? (
                    <div className="space-y-2 border-t border-[#24303F] pt-2.5">
                      <div className="text-xs font-bold text-amber-300">
                        تقييم ٥ ثواني: إيه رأيك في الجولة دي عشان نضبط الجاية؟
                      </div>
                      <div className="grid grid-cols-2 gap-2" dir="ltr">
                        {(
                          [
                            ['just_right', 'Just Right'],
                            ['too_heavy', 'Too Heavy'],
                            ['too_easy', 'Too Easy'],
                            ['confusing', 'Confusing'],
                          ] as Array<[MissionFeedbackRating, string]>
                        ).map(([rating, label]) => (
                          <button
                            key={rating}
                            type="button"
                            onClick={() => recordMissionFeedback(rating)}
                            className="min-h-[40px] rounded-xl bg-[#0B0F14] border border-[#24303F] hover:border-[#F5B700] text-slate-200 text-xs font-bold"
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-emerald-300">تم حفظ تقييمك وتحديث الخطة التكيفية ✓</p>
                  )}
                </section>
              )}

              {/* Next Bootcamp Round Card (Replaces Misleading "Today's Mission"!) */}
              {activeDrop ? (
                <section className="rounded-2xl bg-[#131A22] border border-[#24303F] p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F5B700] bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-lg font-mono-tabular">
                      {bootcamp.todayRoundsDone < bootcamp.todayRoundsTarget
                        ? `Round ${bootcamp.todayRoundsDone + 1} of ${bootcamp.todayRoundsTarget} · 12m`
                        : `Bonus Round #${bootcamp.todayRoundsDone + 1} · 12m`}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      Exam: {SUBJECT_META[activeDrop.subject].examLabel}
                    </span>
                  </div>

                  {activeRec?.fromExamWeakness && activeRec.priorityReasonAr && (
                    <div
                      className="rounded-xl bg-rose-500/15 border border-rose-500/45 px-3 py-2 text-[11px] text-rose-200 font-semibold"
                      dir="rtl"
                    >
                      🎯 أولوية علاج تلقائية: {activeRec.priorityReasonAr}
                    </div>
                  )}

                  <div dir="rtl" className="space-y-1.5">
                    <div className="text-xs font-semibold text-sky-300">
                      {SUBJECT_META[activeDrop.subject].nameAr}
                    </div>
                    <h1
                      className="text-lg font-bold text-white leading-snug"
                      dir={
                        activeDrop.subject === 'arabic' || activeDrop.subject === 'social'
                          ? 'rtl'
                          : 'ltr'
                      }
                    >
                      {getLessonTitle(activeDrop.subject, activeDrop.id)}
                    </h1>
                  </div>

                  <div
                    className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 space-y-1.5 text-xs text-slate-300"
                    dir="rtl"
                  >
                    <div className="text-[11px] font-bold text-slate-400">
                      جولة سريعة (١٢ دقيقة ← راحة ٣ دقايق ← الجولة الجاية):
                    </div>
                    <div>١) اسمع الشرح وبص على السبورة</div>
                    <div>٢) حل ٥ أسئلة تدريب متنوعة بالتلميحات وشرح الصح والغلط</div>
                    <div>٣) حل ٥ أسئلة مطابقة للنماذج الاسترشادية والنتيجة في الآخر</div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      launchMission(activeDrop.subject, activeDrop.id, state.ui.defaultBlockMin)
                    }
                    className="w-full min-h-[54px] rounded-xl bg-[#F5B700] hover:bg-amber-400 text-[#0B0F14] font-extrabold text-base flex items-center justify-center gap-2 shadow-lg shadow-amber-500/15"
                  >
                    <span>
                      {state.ui.defaultBlockMin === 2
                        ? `Start Round ${bootcamp.todayRoundsDone + 1} (2-Min)`
                        : `Start Round ${bootcamp.todayRoundsDone + 1}/${bootcamp.todayRoundsTarget}`}
                    </span>
                    <ExternalLink className="w-4 h-4" />
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        launchMission(
                          activeDrop.subject,
                          activeDrop.id,
                          state.ui.defaultBlockMin === 2 ? 12 : 2,
                        )
                      }
                      className="min-h-[44px] px-2 rounded-xl bg-emerald-500/15 border border-emerald-500/45 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>
                        {state.ui.defaultBlockMin === 2 ? 'Full 12-Min' : '2-Min Quick Start'}
                      </span>
                    </button>

                    {altDrop && (
                      <button
                        type="button"
                        onClick={() => {
                          const fromSub = activeDrop.subject;
                          const toSub = swapped ? primaryDrop!.subject : altDrop.subject;
                          logEventOnly('SUBJECT_SWAP', `${fromSub} -> ${toSub}`, toSub);
                          setSwapped((v) => !v);
                        }}
                        className="min-h-[44px] px-2 rounded-xl bg-[#0B0F14] border border-[#24303F] text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          Swap → {SUBJECT_META[swapped ? primaryDrop!.subject : altDrop.subject].nameEn}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Direct Secondary Launcher to Official PDF Exam Arena */}
                  <button
                    type="button"
                    onClick={() => openExamArena()}
                    className="w-full min-h-[44px] rounded-xl bg-sky-500/15 border border-sky-500/45 hover:border-sky-400 text-sky-200 text-xs font-extrabold flex items-center justify-center gap-2"
                  >
                    <FileText className="w-4 h-4" />
                    <span>
                      Open Official PDF Exam Arena ({bootcamp.todayExamsDone}/{bootcamp.todayExamsTarget} Today)
                    </span>
                  </button>
                </section>
              ) : (
                <section
                  className="rounded-2xl bg-[#131A22] border border-[#22C55E]/40 p-5 text-center space-y-3"
                  dir="rtl"
                >
                  <CheckCircle2 className="w-8 h-8 text-[#22C55E] mx-auto" />
                  <h2 className="text-lg font-bold text-white">
                    {bootcamp.todayExamsDone >= bootcamp.todayExamsTarget
                      ? 'بطل! معسكر النهارده مكتمل ١٠٠٪ 🏆'
                      : 'خلصت الجولات — فاضل امتحانات الـ PDF الرسمية!'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => openExamArena()}
                    className="w-full min-h-[46px] rounded-xl bg-sky-500 text-[#0B0F14] font-extrabold text-xs"
                    dir="ltr"
                  >
                    Open Official PDF Exam Arena →
                  </button>
                </section>
              )}

              {/* Rotating Daily Scholarship Document Check */}
              {renderDailyDocCard()}

              {/* 1-Tap Unified 129-Clip Offline Audio Manager */}
              {renderOfflineAudioCard()}

              {/* Personalized Istanbul Intel Card */}
              {nextIstanbulCard && (
                <section
                  className="rounded-2xl bg-[#131A22]/85 border border-[#24303F] p-4 space-y-2.5"
                  dir="rtl"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-sky-300">
                      <Compass className="w-4 h-4" />
                      <span className="text-xs font-bold">معلومة سريعة عن تركيا (مختارة لميولك)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateState((s) => {
                          const logged = appendBehavioralEvent(
                            s,
                            'TURKEY_CARD_SKIP',
                            nextIstanbulCard.titleAr,
                          );
                          return {
                            ...logged,
                            tier2: {
                              ...logged.tier2,
                              intelSkippedIds: [...logged.tier2.intelSkippedIds, nextIstanbulCard.id],
                            },
                          };
                        });
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-[#0B0F14] border border-[#24303F] text-xs font-semibold text-slate-300"
                    >
                      Skip
                    </button>
                  </div>
                  <h3 className="text-sm font-bold text-white">{nextIstanbulCard.titleAr}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{nextIstanbulCard.factAr}</p>
                  <p className="text-[11px] text-slate-400 leading-relaxed border-t border-[#24303F] pt-2">
                    {nextIstanbulCard.tradeoffAr}
                  </p>
                </section>
              )}
            </>
          )}

          {/* ==================== TAB 2: SUBJECTS (140-MARK 4-STATE MAP + 293 COUNTER) ==================== */}
          {tab === 'subjects' && (
            <section className="space-y-3">
              {/* Verified Jan 2027 Exam Calendar Strip */}
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-3.5 space-y-2" dir="rtl">
                <div className="flex items-center gap-1.5 text-[#F5B700]">
                  <Calendar className="w-4 h-4" />
                  <h2 className="text-xs font-bold">جدول امتحانات يناير ٢٠٢٧ (خطة التدرج العكسي)</h2>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  <span className="px-2 py-1 rounded bg-[#0B0F14] border border-[#24303F] text-slate-300">
                    ٣–٤ يناير: مستوى رفيع
                  </span>
                  <span className="px-2 py-1 rounded bg-[#0B0F14] border border-[#24303F] text-slate-400">
                    ٧ يناير: إجازة
                  </span>
                  <span className="px-2 py-1 rounded bg-[#0B0F14] border border-[#24303F] text-slate-300">
                    ١٤ يناير: دين
                  </span>
                  <span className="px-2 py-1 rounded bg-amber-500/15 border border-amber-500/40 text-amber-200 font-bold">
                    ١٦ عربي(٤٠) · ١٧ دراسات(٢٠) · ١٨ إنجليزي(٣٠) · ٢٠ ماث(٣٠) · ٢١ ساينس(٢٠)
                  </span>
                </div>
              </div>

              {/* 1-Tap Offline Audio Manager */}
              {renderOfflineAudioCard()}

              {/* Total Guiding Model Question Coverage Banner */}
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-2.5">
                <div className="flex items-center justify-between" dir="rtl">
                  <h2 className="text-sm font-bold text-white">
                    تغطية أسئلة النماذج الاسترشادية ({totalCoverageStats.total})
                  </h2>
                  <span className="font-mono-tabular text-xs font-bold text-[#F5B700]">
                    {totalCoverageStats.seen} / {totalCoverageStats.total}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] py-2 px-1">
                    <div className="text-[10px] text-slate-400">Total</div>
                    <div className="text-sm font-extrabold text-white font-mono-tabular">
                      {totalCoverageStats.total}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] py-2 px-1">
                    <div className="text-[10px] text-sky-400">Seen</div>
                    <div className="text-sm font-extrabold text-sky-300 font-mono-tabular">
                      {totalCoverageStats.seen}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] py-2 px-1">
                    <div className="text-[10px] text-emerald-400">Correct</div>
                    <div className="text-sm font-extrabold text-emerald-300 font-mono-tabular">
                      {totalCoverageStats.correct}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] py-2 px-1">
                    <div className="text-[10px] text-amber-400">Unseen Left</div>
                    <div className="text-sm font-extrabold text-amber-300 font-mono-tabular">
                      {totalCoverageStats.unseenLeft}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0B0F14] border border-purple-500/35 py-2 px-1">
                    <div className="text-[10px] text-purple-300">Repeated 2x</div>
                    <div className="text-sm font-extrabold text-purple-200 font-mono-tabular">
                      {totalCoverageStats.repeated2x}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0B0F14] border border-fuchsia-500/35 py-2 px-1">
                    <div className="text-[10px] text-fuchsia-300">Repeated 3x+</div>
                    <div className="text-sm font-extrabold text-fuchsia-200 font-mono-tabular">
                      {totalCoverageStats.repeated3xPlus}
                    </div>
                  </div>
                </div>
              </div>

              {sectors.map((sec) => {
                const cov = coverage[sec.subject];
                const covPct = Math.round((cov.seen / Math.max(1, cov.total)) * 100);
                const conf = state.innerMirror.confidenceBySubject[sec.subject];
                const bestItem = pickBestForSubject(items, sec.subject, today);
                return (
                  <div
                    key={sec.subject}
                    className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div dir="rtl">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">
                            {SUBJECT_META[sec.subject].nameAr}
                          </span>
                          {typeof conf === 'number' && (
                            <span
                              className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 font-mono-tabular"
                              dir="ltr"
                            >
                              Conf {conf}/10
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {sec.marks} درجة · {SUBJECT_META[sec.subject].examLabel} · باقي {sec.daysLeft}{' '}
                          يوم
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            openExamArena(getNextUnseenModelForSubject(sec.subject, state.pdfExams ?? []))
                          }
                          className="min-h-[42px] px-2.5 rounded-xl bg-sky-500/20 border border-sky-500/45 text-sky-200 text-[11px] font-bold whitespace-nowrap"
                        >
                          PDF Exam
                        </button>
                        {bestItem && (
                          <button
                            type="button"
                            onClick={() => launchMission(sec.subject, bestItem.id, 12)}
                            className="min-h-[42px] px-3 rounded-xl bg-[#F5B700] text-[#0B0F14] text-xs font-bold whitespace-nowrap"
                          >
                            Start Lesson →
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Exact Question Coverage + Repetition Counters (2x / 3x+) */}
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <div className="rounded-lg bg-[#0B0F14] border border-[#24303F] py-1.5">
                        <div className="text-[10px] text-slate-400">Total</div>
                        <div className="text-xs font-extrabold text-white font-mono-tabular">
                          {cov.total}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#0B0F14] border border-[#24303F] py-1.5">
                        <div className="text-[10px] text-sky-400">Seen</div>
                        <div className="text-xs font-extrabold text-sky-300 font-mono-tabular">
                          {cov.seen}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#0B0F14] border border-[#24303F] py-1.5">
                        <div className="text-[10px] text-emerald-400">Correct</div>
                        <div className="text-xs font-extrabold text-emerald-300 font-mono-tabular">
                          {cov.correct}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#0B0F14] border border-[#24303F] py-1.5">
                        <div className="text-[10px] text-amber-400">Unseen Left</div>
                        <div className="text-xs font-extrabold text-amber-300 font-mono-tabular">
                          {cov.unseenLeft}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#0B0F14] border border-purple-500/35 py-1.5">
                        <div className="text-[10px] text-purple-300">2x Repeat</div>
                        <div className="text-xs font-extrabold text-purple-200 font-mono-tabular">
                          {cov.repeated2x}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#0B0F14] border border-fuchsia-500/35 py-1.5">
                        <div className="text-[10px] text-fuchsia-300">3x+ Repeat</div>
                        <div className="text-xs font-extrabold text-fuchsia-200 font-mono-tabular">
                          {cov.repeated3xPlus}
                        </div>
                      </div>
                    </div>

                    {/* Stage-2 4-State Mastery Breakdown (Untouched / Touched / Solo / Delayed 48h) */}
                    <div className="flex items-center justify-between text-[10px] font-semibold bg-[#0B0F14] border border-[#24303F] rounded-lg px-2.5 py-1.5">
                      <span className="text-slate-400">Untouched: {sec.untouched}</span>
                      <span className="text-sky-300">Touched: {sec.touched}</span>
                      <span className="text-amber-300">Solo: {sec.soloPass}</span>
                      <span className="text-emerald-400">Delayed 48h: {sec.delayedPass}</span>
                    </div>

                    {bestItem && (
                      <div
                        className="text-xs text-slate-300 bg-[#0B0F14] border border-[#24303F] rounded-lg px-3 py-2"
                        dir={sec.subject === 'arabic' || sec.subject === 'social' ? 'rtl' : 'ltr'}
                      >
                        <span className="text-slate-400">Next: </span>
                        {getLessonTitle(sec.subject, bestItem.id)}
                      </div>
                    )}

                    <div className="h-2 w-full rounded-full bg-[#0B0F14] overflow-hidden border border-[#24303F]">
                      <div
                        className="h-full bg-[#22C55E] transition-all"
                        style={{ width: `${covPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* ==================== TAB 3: MYSELF (INNER MIRROR + DISCOVERY + WOOP) ==================== */}
          {tab === 'myself' && (
            <InnerMirrorTab
              state={state}
              analysis={analysis}
              view={mirrorView}
              setView={setMirrorView}
              activeRound={activeRound}
              setActiveRound={setActiveRound}
              onToggleOption={toggleDiscoveryOption}
              onUpdateCustomGoal={(val) =>
                updateState((s) => ({
                  ...s,
                  tier2: {
                    ...s.tier2,
                    discovery: { ...s.tier2.discovery, customGoalText: val },
                  },
                }))
              }
              onSaveRound={saveDiscoveryRound}
              onConfirmProfile={() => {
                updateState((s) => ({
                  ...s,
                  tier2: { ...s.tier2, profileConfirmed: true },
                }));
                flash('Profile confirmed ✓');
              }}
              onSaveInnerMirror={handleSaveInnerMirror}
              onFlash={flash}
            />
          )}

          {/* ==================== TAB 4: TURKEY 2027 CAMP ==================== */}
          {tab === 'turkey' && (
            <TurkeyCampTab
              state={state}
              isPostExam={isPostExam}
              view={turkeyView}
              setView={setTurkeyView}
              onSetBranch={(branch) => {
                updateState((s) => {
                  const logged = appendBehavioralEvent(s, 'TURKEY_PILLAR_SET', `Branch -> ${branch}`);
                  return {
                    ...logged,
                    tier2: { ...logged.tier2, turkeyBranch: branch },
                  };
                });
                flash('Turkey preference updated');
              }}
              onUpdateCamp={handleUpdateTurkeyCamp}
              onLogOnly={(t, d) => logEventOnly(t, d)}
              onSkipIntel={(cardId) => {
                updateState((s) => {
                  const logged = appendBehavioralEvent(s, 'TURKEY_CARD_SKIP', cardId);
                  return {
                    ...logged,
                    tier2: {
                      ...logged.tier2,
                      intelSkippedIds: Array.from(new Set([...logged.tier2.intelSkippedIds, cardId])),
                    },
                  };
                });
                flash('Card skipped');
              }}
              onFlash={flash}
            />
          )}

          {/* ==================== TAB 5: DAD BRIEF, DOCS & BEHAVIORAL LOG ==================== */}
          {tab === 'dad' && (
            <section className="space-y-4" dir="rtl">
              {renderDailyDocCard()}

              {/* Full 8-Document Checklist */}
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setAllDocsOpen((v) => !v)}
                  className="w-full min-h-[48px] px-4 flex items-center justify-between text-xs font-bold text-sky-300"
                >
                  <span className="flex items-center gap-2">
                    <FileCheck2 className="w-4 h-4" />
                    <span>
                      View All 8 Docs ({state.docsState.readyIds.length}/{TDV_DOCUMENTS.length} Ready)
                    </span>
                  </span>
                  {allDocsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {allDocsOpen && (
                  <div className="px-4 pb-4 space-y-2 border-t border-[#24303F] pt-3">
                    {TDV_DOCUMENTS.map((doc) => {
                      const isReady = state.docsState.readyIds.includes(doc.id);
                      return (
                        <div
                          key={doc.id}
                          className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                            isReady
                              ? 'bg-emerald-500/10 border-emerald-500/40'
                              : 'bg-[#0B0F14] border-[#24303F]'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <div className="text-xs font-bold text-white">{doc.titleAr}</div>
                            <div className="text-[11px] text-slate-400">{doc.detailAr}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleDocReady(doc.id)}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold shrink-0 ${
                              isReady
                                ? 'bg-emerald-500 text-[#0B0F14]'
                                : 'bg-[#131A22] border border-[#24303F] text-slate-300'
                            }`}
                            dir="ltr"
                          >
                            {isReady ? 'Ready ✓' : 'Mark Ready'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ONE Unified Master Report (.txt) Card — All Actions Apply to This Single File */}
              <div className="rounded-2xl bg-[#131A22] border border-[#F5B700]/45 p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[#F5B700]">
                    <Activity className="w-4 h-4 shrink-0" />
                    <h2 className="text-sm font-bold">التقرير الموحّد الشامل (.txt)</h2>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-slate-400" dir="ltr">
                    {state.behavioralLog.length} events · {today}
                  </span>
                </div>

                {/* Live Auto-Sync + Unique Message Code Status */}
                <div className="rounded-xl bg-[#0B0F14] border border-sky-500/30 px-3 py-2 text-[11px] text-slate-300 flex items-center justify-between gap-2">
                  <span>إرسال فوري كملف .txt + تأكيد ٩ مساءً</span>
                  <span className="font-mono-tabular text-[10px] font-bold text-sky-300 shrink-0" dir="ltr">
                    {state.sync.lastMsgCode
                      ? `${state.sync.lastMsgCode} · ${state.sync.lastSyncStatus === 'synced' ? 'Synced ✓' : 'Pending'}`
                      : 'Auto-Sync Ready'}
                  </span>
                </div>

                {/* Aser's Optional Request for Dad Tonight (included at top of the unified .txt) */}
                <div className="space-y-1.5">
                  <div className="text-xs text-slate-400">طلب آسر من بابا الليلة (يظهر في أول الملف):</div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {ASER_REQUEST_CHIPS.map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() =>
                          updateState((s) => ({ ...s, briefRequest: chip.id as AserRequestId }))
                        }
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-right text-xs font-semibold flex items-center justify-between ${
                          state.briefRequest === chip.id
                            ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-white'
                            : 'bg-[#0B0F14] border-[#24303F] text-slate-300'
                        }`}
                      >
                        <span>{chip.labelAr}</span>
                        <span className="text-[11px] font-bold text-sky-400">
                          {state.briefRequest === chip.id ? 'Selected' : 'Select'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Unified Report Live Preview */}
                <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 text-[11px] text-slate-200 whitespace-pre-line leading-relaxed max-h-56 overflow-y-auto">
                  {fullAnalysisText}
                </div>

                {/* Single Unified Action Set for the ONE .txt Report */}
                <div className="space-y-2" dir="ltr">
                  <button
                    type="button"
                    disabled={sendingKind !== null}
                    onClick={() => handleTelegramSend('cycle_analysis', fullAnalysisText)}
                    className="w-full min-h-[48px] rounded-xl bg-[#F5B700] hover:bg-amber-400 disabled:opacity-60 text-[#0B0F14] font-extrabold text-xs flex items-center justify-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {sendingKind !== null ? 'Sending .txt...' : 'Send .txt to Telegram'}
                    </span>
                  </button>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const code =
                          state.sync.lastMsgCode || makeMsgCode(today, Math.max(1, state.sync.rev));
                        downloadTextFile(`SuperAser_Report_${code}.txt`, fullAnalysisText);
                        flash(`Downloaded SuperAser_Report_${code}.txt ✓`);
                      }}
                      className="min-h-[44px] px-2 rounded-xl bg-sky-500/20 border border-sky-500/50 text-sky-200 font-bold text-[11px] flex items-center justify-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>Download .txt</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        const code =
                          state.sync.lastMsgCode || makeMsgCode(today, Math.max(1, state.sync.rev));
                        const file = new File(
                          ['\uFEFF' + fullAnalysisText],
                          `SuperAser_Report_${code}.txt`,
                          { type: 'text/plain;charset=utf-8' },
                        );
                        const nav = navigator as Navigator & {
                          canShare?: (d: { files?: File[] }) => boolean;
                        };
                        if (nav.share && nav.canShare?.({ files: [file] })) {
                          try {
                            await nav.share({
                              title: `SuperAser Report ${code}`,
                              text: brief.plainText,
                              files: [file],
                            });
                            flash('Shared .txt file ✓');
                            return;
                          } catch {
                            /* cancelled */
                          }
                        }
                        window.open(
                          `https://wa.me/?text=${encodeURIComponent(fullAnalysisText.slice(0, 3800))}`,
                          '_blank',
                        );
                      }}
                      className="min-h-[44px] px-2 rounded-xl bg-[#22C55E] text-[#0B0F14] font-bold text-[11px] flex items-center justify-center gap-1"
                    >
                      <Send className="w-3.5 h-3.5 shrink-0" />
                      <span>WhatsApp</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(fullAnalysisText);
                          flash('Full Report copied ✓');
                        } catch {
                          flash('Copy failed');
                        }
                      }}
                      className="min-h-[44px] px-2 rounded-xl bg-[#0B0F14] border border-[#24303F] text-slate-200 font-bold text-[11px] flex items-center justify-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                      <span>Copy</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Privacy & Advanced Options */}
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((v) => !v)}
                  className="w-full min-h-[48px] px-4 flex items-center justify-between text-xs font-bold text-slate-300"
                >
                  <span className="flex items-center gap-2">
                    <Settings className="w-4 h-4 text-slate-400" />
                    <span>Privacy &amp; Advanced Options</span>
                  </span>
                  {advancedOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {advancedOpen && (
                  <div className="px-4 pb-4 space-y-3 border-t border-[#24303F] pt-3">
                    <div className="grid grid-cols-2 gap-2" dir="ltr">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(buildSanitizedSnapshot(state));
                            flash('Progress snapshot copied');
                          } catch {
                            flash('Copy failed');
                          }
                        }}
                        className="min-h-[44px] rounded-xl bg-[#0B0F14] border border-[#24303F] text-slate-200 text-xs font-semibold"
                      >
                        Export Progress
                      </button>

                      {!confirmWipe ? (
                        <button
                          type="button"
                          onClick={() => setConfirmWipe(true)}
                          className="min-h-[44px] rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear Private Data</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setState((s) => wipeTier2Vault(s));
                            setConfirmWipe(false);
                            flash('Private data cleared');
                          }}
                          className="min-h-[44px] rounded-xl bg-rose-600 text-white text-xs font-bold"
                        >
                          Confirm Clear
                        </button>
                      )}
                    </div>

                    <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[#F5B700] text-xs font-bold">
                        <ShieldAlert className="w-4 h-4" />
                        <span>Egypt Support Helplines</span>
                      </div>
                      <div className="flex flex-wrap gap-2 font-mono-tabular text-xs" dir="ltr">
                        <a
                          href="tel:123"
                          className="px-2.5 py-1 rounded bg-[#131A22] border border-[#24303F] text-white"
                        >
                          123
                        </a>
                        <a
                          href="tel:16328"
                          className="px-2.5 py-1 rounded bg-[#131A22] border border-[#24303F] text-white"
                        >
                          16328
                        </a>
                        <a
                          href="tel:16000"
                          className="px-2.5 py-1 rounded bg-[#131A22] border border-[#24303F] text-white"
                        >
                          16000
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Clean 5-Tab Bottom Navigation — 100% English Labels */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#0B0F14]/95 backdrop-blur border-t border-[#24303F] px-1.5 pt-1.5 pb-[calc(8px+env(safe-area-inset-bottom))]">
        <div className="max-w-[430px] mx-auto grid grid-cols-5 gap-1">
          {(
            [
              ['today', 'Today', Crosshair],
              ['subjects', 'Subjects', BookOpen],
              ['myself', 'Myself', Sparkles],
              ['turkey', 'Turkey', Compass],
              ['dad', 'Dad Brief', Shield],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSwitchTab(id)}
                className={`min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition ${
                  active ? 'text-[#F5B700] bg-[#131A22]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-semibold">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
