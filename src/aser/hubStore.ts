// Tier-1 + Tier-2 Local Vault Store + Closed-Loop Adaptive Cycle Engine for Super Aser v2.0
import { OUTBOX_KEY, type DropEvent, type SubjectId } from './contract';
import {
  TDV_DOCUMENTS,
  analyzeAserProfile,
  type AserAnalysisReport,
  type DiscoveryResponses,
  type ScholarshipDocItem,
} from './discoveryEngine';
import { LESSON_TITLES } from './lessonTitles';
import { SUBJECT_META, daysBetween, todayCairo } from './triage';

export type TurkeyBranch = 'unexplored' | 'A_curious' | 'B_ambivalent' | 'C_muted';
export type AserRequestId = 'none' | 'quiet' | 'no_dinner_quiz' | 'tea_snack' | 'review_paper';
export type MissionFeedbackRating = 'just_right' | 'too_heavy' | 'too_easy' | 'confusing';

export const BACKEND_BASE_URL = 'https://cinderella-science.vercel.app';
export const QCOVERAGE_KEY = 'aser.qcoverage.v1';

// Verified exact Guiding Model question counts across all 5 study apps (293 total)
export const SUBJECT_QUESTION_TOTALS: Record<SubjectId, number> = {
  arabic: 54,
  social: 48,
  english: 54,
  math: 65,
  science: 72,
};

export interface SubjectCoverage {
  total: number;
  seen: number;
  correct: number;
  unseenLeft: number;
}

export interface MissionFeedbackEntry {
  day: string;
  subjectId: SubjectId;
  archetypeId: string;
  rating: MissionFeedbackRating;
}

export interface DocsChecklistState {
  readyIds: string[];
  /** day (YYYY-MM-DD) -> array of docIds marked "Not Yet" today so rotation moves on */
  deferredToday: Record<string, string[]>;
}

export interface Hypothesis {
  id: string;
  dimension: 'blockMin' | 'arabicBridgeDefault' | 'tone';
  proposedValue: number | boolean | string;
  summaryAr: string;
  signalCount: number;
  distinctDays: string[];
  memberCheck: 'accumulating' | 'awaiting_aser' | 'spot_on' | 'off_base';
  cooldownUntil?: string;
}

export interface HubState {
  schemaVersion: '1.0.0';
  onboarded: boolean;
  firstLaunchDay: string;
  ui: {
    defaultBlockMin: 2 | 12;
    arabicBridgeDefault: boolean;
    tone: 'direct' | 'calm';
  };
  events: DropEvent[];
  lastDayByItem: Record<string, string>;
  blocksBySubject: Partial<Record<SubjectId, number>>;
  activeDays: string[];
  lastSubject: SubjectId | null;
  briefRequest: AserRequestId;
  briefSentDays: string[];
  docsState: DocsChecklistState;
  feedbackHistory: MissionFeedbackEntry[];
  sync: {
    rev: number;
    lastSyncedRev: number;
    lastMsgCode: string | null;
    lastSyncStatus: 'idle' | 'synced' | 'pending';
  };
  tier2: {
    turkeyBranch: TurkeyBranch;
    intelSkippedIds: string[];
    intelOpenedIds: string[];
    scenariosAnswered: Array<{ day: string; scenarioId: string; choiceId: string }>;
    hypotheses: Hypothesis[];
    discovery: DiscoveryResponses;
    profileConfirmed: boolean;
  };
}

const HUB_STATE_KEY = 'superaser.vault.v1';

export const ASER_REQUEST_CHIPS: Array<{ id: AserRequestId; labelAr: string; briefLine: string }> = [
  { id: 'none', labelAr: 'مفيش طلب خاص', briefLine: 'مفيش طلب خاص الليلة.' },
  { id: 'quiet', labelAr: 'أوضة هادية 20 دقيقة', briefLine: 'أوضة هادية وقت المذاكرة بدون مقاطعة.' },
  { id: 'no_dinner_quiz', labelAr: 'بلاش أسئلة مذاكرة ع العشا', briefLine: 'بلاش أسئلة عن المذاكرة وقت العشا.' },
  { id: 'tea_snack', labelAr: 'كوباية شاي أو سناك', briefLine: 'كوباية شاي أو سناك خفيف.' },
  { id: 'review_paper', labelAr: 'نراجع ورقة سوا بعدين', briefLine: 'نراجع سؤال واحد سوا لما أكون جاهز.' },
];

export interface IstanbulCard {
  id: string;
  titleAr: string;
  factAr: string;
  tradeoffAr: string;
}

// 8 Verified, Honest, Two-Sided "Istanbul Intel" Cards (Stage-3 Dream Team Consensus, Dec 2026).
export const ISTANBUL_INTEL_CARDS: IstanbulCard[] = [
  {
    id: 'ist_01',
    titleAr: 'فصل فيه ٩٧ دولة تحت سقف واحد',
    factAr:
      'مدارس إمام وخطيب الدولية في تركيا فيها أكتر من ٢٠٠٠ طالب دولي من ٩٧ دولة جنب طلاب أتراك متفوقين دخلوا بامتحان وطني — صداقات عابرة للقارات من أولى ثانوي.',
    tradeoffAr: 'بصراحة: العيشة وسط جنسيات وعادات مختلفة محتاجة صبر ومرونة في الأول.',
  },
  {
    id: 'ist_02',
    titleAr: 'مش مدرسة دين وبس: منهج ثانوي كامل',
    factAr:
      'من تانية ثانوي بتدرس رياضيات وفيزياء وكيمياء وأحياء وتاريخ وجغرافيا بالتركي، جنب القرآن والعربي والعلوم الشرعية (٤٥ حصة أسبوعياً).',
    tradeoffAr: 'بصراحة: الأسبوع الدراسي تقيل وطويل مقارنة بالمدرسة العادية.',
  },
  {
    id: 'ist_03',
    titleAr: 'حقيقة اللغة التركية: مفيش سنة تحضيرية منفصلة',
    factAr:
      'في الثانوي مفيش سنة لغة منفصلة زي الجامعة؛ أولى ثانوي نفسها فيها ٢٠ حصة تركي أسبوعياً مع دروس تقوية مسائية عشان تدخل على المواد العلمية بالتركي بسرعة.',
    tradeoffAr:
      'بصراحة: أول ٦ شهور في التركي تحدي حقيقي، ومادة الأدب التركي والقرآن لازم تنجح فيهم منفردين.',
  },
  {
    id: 'ist_04',
    titleAr: 'درونز، برمجة، وكورة قدم في السكن',
    factAr:
      'في المدارس دي ورش روبوتات وبرمجة، وبطولات كرة قدم درونز (Drone Football)، ومناظرات بـ١١ لغة، وكورة وتايكوندو، ومعسكرات صيف وشتاء فيها سباحة وكشافة.',
    tradeoffAr:
      'بصراحة: الأنشطة بتختلف من مدينة لمدينة، والتوزيع على المدرسة بيكون بقرار الوقف مش اختيار شخصي.',
  },
  {
    id: 'ist_05',
    titleAr: 'الطريق مفتوح للهندسة والطب مش الشريعة بس',
    factAr:
      'في إحصائيات الخريجين (زي مدرسة مولانا بقونية)، هندسة الكمبيوتر والميكانيكا والطب والقانون في الصدارة، ووقف الديانة عامل منحة جامعية خاصة (Mezun Akademi) لكل التخصصات لخريجي المدرسة بمجموع ≥٨٠٪.',
    tradeoffAr:
      'بصراحة: مفيش مقعد طب أو هندسة محجوز تلقائياً — القبول الجامعي تنافسي ومحتاج مجموع عالي وتركي قوي.',
  },
  {
    id: 'ist_06',
    titleAr: 'تغطية كاملة وتذكرة لمصر كل صيف',
    factAr:
      'المنحة بتغطي السكن الداخلي، و٣ وجبات سخنة يومياً، والكتب والزي المدرسي، والعلاج في مستشفيات متعاقدة، وتصريح الإقامة، وبدل ملابس شتوية، ومصروف شهري، وتذكرة طيران رايح جاي لمصر كل صيف.',
    tradeoffAr: 'بصراحة: رقم المصروف الشهري بيتحدد سنوياً ومش ثابت، وهو مصروف جيب مش مرتب.',
  },
  {
    id: 'ist_07',
    titleAr: 'الوجه الصريح (١): نظام السكن والموبايل',
    factAr:
      'السكن الداخلي منظم جداً وفيه مذاكرة مسائية إجبارية (Etüt) مع مشرفين ومكتبة وملاعب وقاعة كمبيوتر.',
    tradeoffAr:
      'بصراحة: الموبايل ممنوع جوه الفصل ووقت النوم والمذاكرة، والخروج في الويك إند بإذن ولي الأمر ومواعيد عودة صارمة.',
  },
  {
    id: 'ist_08',
    titleAr: 'الوجه الصريح (٢): الغربة وسنة إضافية',
    factAr:
      'السفر في سن ١٥ سنة تجربة بتبني شخصية مستقلة بسرعة، والشهادة معتمدة في مصر وبتفتحلك اختيارات جوه وبره.',
    tradeoffAr:
      'بصراحة: أول شهور الغربة وأكل المطعم مش سهلين، وكمان الثانوية التركية ٤ سنين (تخرج ~٢٠٣١). قرار محترم سواء اختارته أو لأ.',
  },
];

const FATHER_CUES: Record<'rest' | 'light' | 'solid', Array<{ doAr: string; stopAr: string }>> = {
  rest: [
    {
      doAr: 'يوم راحة مخطط له — افتح كلام عادي عن يومه أو لعبه بدون ذكر امتحانات.',
      stopAr: 'ممنوع سؤال «ذاكرت ولا لأ؟» أو النظرات القلقة النهارده.',
    },
    {
      doAr: 'حافظ على نومه (8 ساعات) ووجبة هادية، واطمئن إن بكرة بداية جديدة.',
      stopAr: 'ممنوع التذكير بمجهود التطبيقات أو المقارنة بأي حد.',
    },
  ],
  light: [
    {
      doAr: 'قوله جملة واحدة هادية: «عاش إنك بدأت النهارده» واقفل الكلام في المذاكرة.',
      stopAr: 'ممنوع تزود عليه الهدف («حلو، يلا ذاكر ساعتين كمان!»).',
    },
    {
      doAr: 'اسأله بهدوء لو محتاج حاجة لوجستية بس (ورق، شاي، هدوء).',
      stopAr: 'ممنوع تسأله جاب كام في الأسئلة أو غلط في إيه.',
    },
  ],
  solid: [
    {
      doAr: 'احترم وقت راحته ولعبه بعد ما خلص البلوكات — ده اللي بيثبّت العادة.',
      stopAr: 'ممنوع فتح موضوع السفر أو تركيا كشرط أو مكافأة على المذاكرة.',
    },
    {
      doAr: 'قدّر التزامه بالروتين («التزامك بالبلوكات النهارده ذكي جداً») بدون مبالغة.',
      stopAr: 'ممنوع الامتحانات المفاجئة أو سؤاله عن تفاصيل أخطائه.',
    },
  ],
};

function defaultState(): HubState {
  const today = todayCairo();
  return {
    schemaVersion: '1.0.0',
    onboarded: false,
    firstLaunchDay: today,
    ui: {
      defaultBlockMin: 12,
      arabicBridgeDefault: true,
      tone: 'direct',
    },
    events: [],
    lastDayByItem: {},
    blocksBySubject: {},
    activeDays: [],
    lastSubject: null,
    briefRequest: 'none',
    briefSentDays: [],
    docsState: {
      readyIds: [],
      deferredToday: {},
    },
    feedbackHistory: [],
    sync: {
      rev: 0,
      lastSyncedRev: 0,
      lastMsgCode: null,
      lastSyncStatus: 'idle',
    },
    tier2: {
      turkeyBranch: 'unexplored',
      intelSkippedIds: [],
      intelOpenedIds: [],
      scenariosAnswered: [],
      hypotheses: [],
      discovery: {
        answers: {},
        customGoalText: '',
        completedRounds: [],
      },
      profileConfirmed: false,
    },
  };
}

export function loadHubState(): HubState {
  try {
    const raw = localStorage.getItem(HUB_STATE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<HubState>;
    const base = defaultState();
    const parsedTier2 = parsed.tier2 ?? base.tier2;
    return {
      ...base,
      ...parsed,
      ui: { ...base.ui, ...(parsed.ui ?? {}) },
      docsState: {
        readyIds: Array.isArray(parsed.docsState?.readyIds) ? parsed.docsState.readyIds : [],
        deferredToday: parsed.docsState?.deferredToday ?? {},
      },
      feedbackHistory: Array.isArray(parsed.feedbackHistory) ? parsed.feedbackHistory : [],
      sync: {
        rev: typeof parsed.sync?.rev === 'number' ? parsed.sync.rev : 0,
        lastSyncedRev: typeof parsed.sync?.lastSyncedRev === 'number' ? parsed.sync.lastSyncedRev : 0,
        lastMsgCode: typeof parsed.sync?.lastMsgCode === 'string' ? parsed.sync.lastMsgCode : null,
        lastSyncStatus: parsed.sync?.lastSyncStatus ?? 'idle',
      },
      tier2: {
        ...base.tier2,
        ...parsedTier2,
        discovery: {
          answers: parsedTier2.discovery?.answers ?? {},
          customGoalText: parsedTier2.discovery?.customGoalText ?? '',
          completedRounds: Array.isArray(parsedTier2.discovery?.completedRounds)
            ? parsedTier2.discovery.completedRounds
            : [],
        },
        profileConfirmed: Boolean(parsedTier2.profileConfirmed),
      },
    };
  } catch {
    return defaultState();
  }
}

export function saveHubState(state: HubState): void {
  localStorage.setItem(HUB_STATE_KEY, JSON.stringify(state));
}

/** Read real per-subject Guiding Model question coverage from shared same-origin localStorage. */
export function readQuestionCoverage(): Record<SubjectId, SubjectCoverage> {
  let stored: Partial<Record<SubjectId, { seen?: string[]; correct?: string[] }>> = {};
  try {
    const raw = localStorage.getItem(QCOVERAGE_KEY);
    if (raw) stored = JSON.parse(raw);
  } catch {
    stored = {};
  }

  const subjects: SubjectId[] = ['arabic', 'social', 'english', 'math', 'science'];
  const result = {} as Record<SubjectId, SubjectCoverage>;

  for (const s of subjects) {
    const total = SUBJECT_QUESTION_TOTALS[s];
    const entry = stored[s];
    const seenSet = new Set<string>(Array.isArray(entry?.seen) ? entry.seen : []);
    const correctSet = new Set<string>(Array.isArray(entry?.correct) ? entry.correct : []);
    // Also union any seen practice IDs recorded before this upgrade
    try {
      const legacyRaw = localStorage.getItem(`sa_seen_p_${s}`);
      if (legacyRaw) {
        const arr = JSON.parse(legacyRaw);
        if (Array.isArray(arr)) {
          for (const id of arr) {
            if (typeof id === 'string') seenSet.add(id);
          }
        }
      }
    } catch {
      /* ignore */
    }
    const seen = Math.min(total, seenSet.size);
    const correct = Math.min(seen, correctSet.size);
    result[s] = {
      total,
      seen,
      correct,
      unseenLeft: Math.max(0, total - seen),
    };
  }
  return result;
}

/** Pick 1 uncompleted TDV 2027 scholarship document per day, rotating automatically. */
export function getTodaysDocPrompt(
  docsState: DocsChecklistState,
  today: string,
): {
  doc: ScholarshipDocItem | null;
  readyCount: number;
  totalCount: number;
  allDone: boolean;
  deferredAllToday: boolean;
} {
  const readySet = new Set(docsState.readyIds);
  const totalCount = TDV_DOCUMENTS.length;
  const remaining = TDV_DOCUMENTS.filter((d) => !readySet.has(d.id));
  if (remaining.length === 0) {
    return { doc: null, readyCount: totalCount, totalCount, allDone: true, deferredAllToday: false };
  }
  const deferredSet = new Set(docsState.deferredToday[today] ?? []);
  const availableToday = remaining.filter((d) => !deferredSet.has(d.id));
  if (availableToday.length === 0) {
    return {
      doc: null,
      readyCount: readySet.size,
      totalCount,
      allDone: false,
      deferredAllToday: true,
    };
  }
  const daySerial = Math.max(0, Math.floor(Date.parse(today) / 86_400_000));
  const picked = availableToday[daySerial % availableToday.length];
  return {
    doc: picked,
    readyCount: readySet.size,
    totalCount,
    allDone: false,
    deferredAllToday: false,
  };
}

/** Ingest verified retrieval receipts emitted by the 5 study apps via aser.outbox.v1. */
export function ingestOutbox(prev: HubState): { next: HubState; newlyIngested: DropEvent[] } {
  let rawOutbox: DropEvent[] = [];
  try {
    rawOutbox = JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? '[]');
  } catch {
    rawOutbox = [];
  }
  if (!Array.isArray(rawOutbox) || rawOutbox.length === 0) {
    return { next: prev, newlyIngested: [] };
  }

  const seenIds = new Set(prev.events.map((e) => e.id));
  const fresh = rawOutbox.filter((e) => e && typeof e.id === 'string' && !seenIds.has(e.id));
  if (fresh.length === 0) {
    localStorage.removeItem(OUTBOX_KEY);
    return { next: prev, newlyIngested: [] };
  }

  const nextEvents = [...prev.events, ...fresh].slice(-200);
  const lastDayByItem = { ...prev.lastDayByItem };
  const blocksBySubject = { ...prev.blocksBySubject };
  const activeDaySet = new Set(prev.activeDays);
  let lastSubject = prev.lastSubject;

  for (const ev of fresh) {
    lastSubject = ev.subjectId;
    if (ev.attempts > 0) {
      lastDayByItem[`${ev.subjectId}:${ev.archetypeId}`] = ev.day;
    }
    if (ev.blocksCompleted > 0) {
      blocksBySubject[ev.subjectId] = (blocksBySubject[ev.subjectId] ?? 0) + ev.blocksCompleted;
      activeDaySet.add(ev.day);
    }
  }

  const hypotheses = evaluateHypotheses(nextEvents, prev.tier2.hypotheses);

  const next: HubState = {
    ...prev,
    events: nextEvents,
    lastDayByItem,
    blocksBySubject,
    activeDays: Array.from(activeDaySet).sort(),
    lastSubject,
    tier2: {
      ...prev.tier2,
      hypotheses,
    },
  };

  localStorage.removeItem(OUTBOX_KEY);
  saveHubState(next);
  return { next, newlyIngested: fresh };
}

function evaluateHypotheses(events: DropEvent[], existing: Hypothesis[]): Hypothesis[] {
  const today = todayCairo();
  const list = [...existing];
  const earlyShorts = events.filter((e) => e.exit === 'early' && e.durationSec > 90 && e.durationSec < 480);
  const distinctDays = Array.from(new Set(earlyShorts.map((e) => e.day))).sort();
  const spanDays =
    distinctDays.length >= 2 ? daysBetween(distinctDays[0], distinctDays[distinctDays.length - 1]) : 0;

  if (earlyShorts.length >= 5 && spanDays >= 10) {
    const idx = list.findIndex((h) => h.id === 'hyp_short_block');
    const prev = idx >= 0 ? list[idx] : null;
    if (!prev || (prev.memberCheck === 'accumulating' && (!prev.cooldownUntil || today > prev.cooldownUntil))) {
      const updated: Hypothesis = {
        id: 'hyp_short_block',
        dimension: 'blockMin',
        proposedValue: 2,
        summaryAr:
          'لاحظت إن 5 جلسات فاتوا وقفوا قبل 8 دقايق — تحب نخلي البداية الافتراضية دقيقتين بدل 12؟',
        signalCount: earlyShorts.length,
        distinctDays,
        memberCheck: 'awaiting_aser',
      };
      if (idx >= 0) list[idx] = updated;
      else list.push(updated);
    }
  }
  return list;
}

export function getWeeklySafeZone(activeDays: string[], today: string): {
  activeCount: number;
  last7: Array<{ day: string; active: boolean; isToday: boolean }>;
} {
  const set = new Set(activeDays);
  const last7: Array<{ day: string; active: boolean; isToday: boolean }> = [];
  const baseMs = Date.parse(today);
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(baseMs - offset * 86_400_000).toISOString().slice(0, 10);
    last7.push({ day: d, active: set.has(d), isToday: offset === 0 });
  }
  return {
    activeCount: last7.filter((x) => x.active).length,
    last7,
  };
}

export function buildFatherBrief(
  state: HubState,
  today: string,
  coverage: Record<SubjectId, SubjectCoverage>,
): {
  rhythm: 'rest' | 'light' | 'solid';
  lines: [string, string, string, string, string];
  plainText: string;
} {
  const todayEvents = state.events.filter((e) => e.day === today);
  const verifiedBlocks = todayEvents.reduce((acc, e) => acc + e.blocksCompleted, 0);
  const subjects = Array.from(new Set(todayEvents.filter((e) => e.attempts > 0).map((e) => e.subjectId)));

  const totalQuestions = Object.values(coverage).reduce((acc, c) => acc + c.total, 0);
  const totalSeen = Object.values(coverage).reduce((acc, c) => acc + c.seen, 0);
  const totalCorrect = Object.values(coverage).reduce((acc, c) => acc + c.correct, 0);
  const readyDocs = state.docsState.readyIds.length;

  const rhythm: 'rest' | 'light' | 'solid' =
    verifiedBlocks >= 2 ? 'solid' : verifiedBlocks === 1 ? 'light' : 'rest';

  const rhythmLabel =
    rhythm === 'solid'
      ? `منتظم (${verifiedBlocks} مهمة مكتملة)`
      : rhythm === 'light'
        ? 'بداية ذكية (مهمة واحدة مكتملة)'
        : 'يوم راحة / إعادة شحن';

  const subjectLine =
    subjects.length > 0
      ? subjects.map((s) => SUBJECT_META[s].nameAr).join(' · ')
      : 'مفيش مواد اتفتحت النهارده';

  const reqObj = ASER_REQUEST_CHIPS.find((c) => c.id === state.briefRequest) ?? ASER_REQUEST_CHIPS[0];
  const dayNum = Number(today.slice(-2)) || 1;
  const cuePair = FATHER_CUES[rhythm][dayNum % FATHER_CUES[rhythm].length];

  const lines: [string, string, string, string, string] = [
    `1) الإيقاع: ${rhythmLabel} · النماذج: ${totalSeen}/${totalQuestions} سؤال (صح ${totalCorrect})`,
    `2) المواد: ${subjectLine} · أوراق المنحة الجاهزة: ${readyDocs}/${TDV_DOCUMENTS.length}`,
    `3) طلب آسر الليلة: ${reqObj.briefLine}`,
    `4) اعمل الليلة (DO): ${cuePair.doAr}`,
    `5) وقّف الليلة (STOP): ${cuePair.stopAr}`,
  ];

  const plainText = `📊 ملخص Super Aser اليومي · ${today}\n${lines.join('\n')}`;
  return { rhythm, lines, plainText };
}

/** Comprehensive Multi-Section Cycle Analysis Dossier (Auto-splits cleanly across Telegram messages). */
export function buildFullCycleAnalysisReport(
  state: HubState,
  analysis: AserAnalysisReport,
  coverage: Record<SubjectId, SubjectCoverage>,
  today: string,
): string {
  const subjects: SubjectId[] = ['arabic', 'social', 'english', 'math', 'science'];

  const totalQuestions = subjects.reduce((acc, s) => acc + coverage[s].total, 0);
  const totalSeen = subjects.reduce((acc, s) => acc + coverage[s].seen, 0);
  const totalCorrect = subjects.reduce((acc, s) => acc + coverage[s].correct, 0);
  const totalUnseen = subjects.reduce((acc, s) => acc + coverage[s].unseenLeft, 0);
  const totalPct = Math.round((totalSeen / Math.max(1, totalQuestions)) * 100);

  const covLines = subjects.map((s) => {
    const c = coverage[s];
    const pct = Math.round((c.seen / Math.max(1, c.total)) * 100);
    const blocks = state.blocksBySubject[s] ?? 0;
    return `  • ${SUBJECT_META[s].nameAr} (${SUBJECT_META[s].nameEn}): شاف ${c.seen}/${c.total} (${pct}%) | صح ${c.correct} | متبقي ${c.unseenLeft} | دروس مكتملة ${blocks}`;
  });

  // Recent studied lessons breakdown (last 6 events)
  const recentLessons = state.events.slice(-6).reverse().map((ev) => {
    const title = LESSON_TITLES[`${ev.subjectId}:${ev.archetypeId}`] ?? ev.archetypeId;
    const mins = Math.max(1, Math.round(ev.durationSec / 60));
    return `  • [${ev.day}] ${SUBJECT_META[ev.subjectId].nameAr} — ${title} (محاولات ${ev.attempts} · صح ${ev.passes} · ${mins} د)`;
  });

  // All 6 inclinations breakdown
  const allInclLines = analysis.allInclinations.map(
    (inc, idx) => `  ${idx + 1}. ${inc.labelAr}: ${inc.pct}%`,
  );

  // Round 1 exact scenario answers
  const r1Lines = analysis.round1DetailsAr.map((row) => `  • ${row.promptAr}\n     ↳ اختار: ${row.pickedAr}`);

  const fbCounts: Record<MissionFeedbackRating, number> = {
    just_right: 0,
    too_heavy: 0,
    too_easy: 0,
    confusing: 0,
  };
  for (const fb of state.feedbackHistory) {
    fbCounts[fb.rating] = (fbCounts[fb.rating] ?? 0) + 1;
  }

  const readyDocs = TDV_DOCUMENTS.filter((d) => state.docsState.readyIds.includes(d.id));
  const pendingDocs = TDV_DOCUMENTS.filter((d) => !state.docsState.readyIds.includes(d.id));

  const stanceLabels: Record<TurkeyBranch, string> = {
    unexplored: 'لم يُحدد بعد',
    A_curious: 'متحمس — يريد التجهيز للمنحة بعد يناير',
    B_ambivalent: 'فضولي لكن متردد — يحتاج معلومات هادية بدون ضغط',
    C_muted: 'رافض السفر حالياً — التركيز على مساره في مصر',
  };

  const totalMinutes = Math.round(
    state.events.reduce((acc, e) => acc + (e.durationSec || 0), 0) / 60,
  );

  const sections = [
    `🧭 SUPER ASER — التقرير التحليلي التفصيلي للدورة التكيفية (${today})`,
    `━━━━━━━━━━━━━━━━━━`,
    `📌 ١) خريطة ميول آسر الكاملة (٦ محاور · الجولات ${analysis.completedRoundsCount}/4):`,
    ...allInclLines,
    ``,
    `📌 ٢) القيم والأهداف وعائق المذاكرة الحقيقي:`,
    `  • أهم القيم: ${analysis.topValuesAr.length ? analysis.topValuesAr.join(' · ') : 'لم تُحدد بعد'}`,
    `  • أسلوب التشجيع المفضل: ${analysis.preferredStyleAr}`,
    `  • هدف آسر (٣–٥ سنوات): ${analysis.statedGoalAr}`,
    `  • الإنجاز اللي هيفخر بيه في ٢٠٢٧: ${analysis.win2027Ar}`,
    `  • أكبر عائق بيخليه يأجل المذاكرة: ${analysis.mainBlockerAr}`,
    ``,
    `📌 ٣) ملف منحة تركيا ٢٠٢٧ (بصراحة آسر):`,
    `  • الموقف الحالي: ${stanceLabels[state.tier2.turkeyBranch]}`,
    `  • ما يشدّه في المنحة: ${analysis.turkeyAttractionAr.length ? analysis.turkeyAttractionAr.join(' · ') : 'لم يُحدد'}`,
    `  • مخاوفه الصريحة: ${analysis.turkeyFearAr.length ? analysis.turkeyFearAr.join(' · ') : 'لم يُحدد'}`,
    `  • جسر الإقناع التكيفي المقترح لآسر: ${analysis.personalizedTurkeyBridgeAr}`,
    ``,
    `📌 ٤) خطة التعامل للأب هذا الأسبوع (مبنية على عائق آسر):`,
    `  ✅ اعمل (DO): ${analysis.fatherDirectiveDoAr}`,
    `  ⛔ وقّف (STOP): ${analysis.fatherDirectiveStopAr}`,
    ``,
    `📌 ٥) تغطية النماذج الاسترشادية (الإجمالي: ${totalSeen}/${totalQuestions} سؤال = ${totalPct}% · صح ${totalCorrect} · متبقي ${totalUnseen}):`,
    ...covLines,
    `  • أيام المذاكرة النشطة: ${state.activeDays.length} يوم · إجمالي وقت المذاكرة: ${totalMinutes} دقيقة`,
    `  • تقييم الـ ٥ ثواني بعد الدروس: مناسب=${fbCounts.just_right} | تقيل=${fbCounts.too_heavy} | سهل=${fbCounts.too_easy} | محتاج توضيح=${fbCounts.confusing}`,
    ...(recentLessons.length > 0
      ? [``, `📌 ٦) آخر الدروس التي تم فتحها/حلّها:`, ...recentLessons]
      : [``, `📌 ٦) آخر الدروس: لم يبدأ درساً بعد — أول مهمة جاهزة على شاشة Today.`]),
    ``,
    `📌 ٧) متابعة مستندات منحة تركيا (${readyDocs.length}/${TDV_DOCUMENTS.length} جاهز):`,
    `  ✅ الجاهزة (${readyDocs.length}): ${readyDocs.length ? readyDocs.map((d) => d.titleAr).join(' | ') : 'لا يوجد بعد'}`,
    `  ⏳ المتبقية (${pendingDocs.length}): ${pendingDocs.length ? pendingDocs.map((d) => d.titleAr).join(' | ') : 'اكتمل الملف بالكامل ✓'}`,
    ``,
    `📌 ٨) تفاصيل اختيارات الجولة الأولى (مواقف الميول):`,
    ...r1Lines,
  ];

  return sections.join('\n');
}

export function makeMsgCode(day: string, rev: number): string {
  const compact = day.replace(/-/g, '').slice(2);
  return `SA-${compact}-R${String(Math.max(1, rev)).padStart(2, '0')}`;
}

/** Explicit user-triggered send to our shared Vercel backend (/api/parent-brief -> Telegram Bot). */
export async function sendReportToBackend(
  kind: 'daily_brief' | 'cycle_analysis',
  text: string,
  meta?: Record<string, unknown>,
  msgCode?: string,
): Promise<{ ok: boolean; msgCode?: string; delivered?: string; reason?: string; error?: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${BACKEND_BASE_URL}/api/parent-brief`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, text, meta, msgCode }),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, reason: data.code || data.reason, error: data.error || `HTTP ${res.status}` };
    }
    return {
      ok: Boolean(data.ok),
      msgCode: data.msgCode,
      delivered: data.delivered,
      reason: data.reason,
      error: data.error,
    };
  } catch (err) {
    return { ok: false, reason: 'NETWORK_ERROR', error: String(err) };
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Dual-delivery automatic sync:
 * 1) Sends instant Telegram notification with unique code [SA-YYMMDD-R##]
 * 2) Saves latest cloud snapshot to Upstash Redis for the 9:00 PM Cairo Daily Backup Cron
 */
export async function autoSyncSnapshot(
  state: HubState,
  trigger: string,
  options?: { sendInstant?: boolean; includeCycleAnalysis?: boolean },
): Promise<{ ok: boolean; msgCode: string; instantSent: boolean; cloudSaved: boolean; reason?: string }> {
  const today = todayCairo();
  const rev = Math.max(1, state.sync.rev);
  const msgCode = makeMsgCode(today, rev);
  const coverage = readQuestionCoverage();
  const analysis = analyzeAserProfile(state.tier2.discovery, state.blocksBySubject);
  const brief = buildFatherBrief(state, today, coverage);
  const cycleAnalysisText = buildFullCycleAnalysisReport(state, analysis, coverage, today);

  const vals = Object.values(coverage);
  const meta = {
    totalSeen: vals.reduce((a, b) => a + b.seen, 0),
    totalQuestions: vals.reduce((a, b) => a + b.total, 0),
    totalCorrect: vals.reduce((a, b) => a + b.correct, 0),
    docsReady: state.docsState.readyIds.length,
    docsTotal: TDV_DOCUMENTS.length,
    discoveryRounds: state.tier2.discovery.completedRounds.length,
  };

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${BACKEND_BASE_URL}/api/aser-sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        msgCode,
        rev,
        day: today,
        trigger,
        dailyBriefText: brief.plainText,
        cycleAnalysisText,
        sendInstant: options?.sendInstant ?? true,
        includeCycleAnalysis: options?.includeCycleAnalysis ?? false,
        meta,
      }),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    return {
      ok: Boolean(res.ok && data.ok),
      msgCode: data.msgCode || msgCode,
      instantSent: Boolean(data.instantSent),
      cloudSaved: Boolean(data.cloudSaved),
      reason: data.reason,
    };
  } catch {
    return { ok: false, msgCode, instantSent: false, cloudSaved: false, reason: 'NETWORK_ERROR' };
  } finally {
    window.clearTimeout(timer);
  }
}

export function buildSanitizedSnapshot(state: HubState): string {
  return JSON.stringify(
    {
      schema: 'superaser.sanitized-snapshot.v2',
      exportedAt: new Date().toISOString(),
      uiPreferences: state.ui,
      totalVerifiedBlocks: Object.values(state.blocksBySubject).reduce((a, b) => a + (b ?? 0), 0),
      blocksBySubject: state.blocksBySubject,
      activeDaysCount: state.activeDays.length,
      docsReadyCount: state.docsState.readyIds.length,
      discoveryCompletedRounds: state.tier2.discovery.completedRounds,
      feedbackCount: state.feedbackHistory.length,
    },
    null,
    2,
  );
}

export function wipeTier2Vault(state: HubState): HubState {
  const next: HubState = {
    ...state,
    tier2: {
      turkeyBranch: 'unexplored',
      intelSkippedIds: [],
      intelOpenedIds: [],
      scenariosAnswered: [],
      hypotheses: [],
      discovery: {
        answers: {},
        customGoalText: '',
        completedRounds: [],
      },
      profileConfirmed: false,
    },
  };
  saveHubState(next);
  return next;
}
