// Tier-1 + Tier-2 Local Vault Store + Closed-Loop Adaptive Cycle Engine for Super Aser v2.0
import { OUTBOX_KEY, type DropEvent, type SubjectId } from './contract';
import {
  TDV_DOCUMENTS,
  analyzeAserProfile,
  type AserAnalysisReport,
  type DiscoveryResponses,
  type ScholarshipDocItem,
} from './discoveryEngine';
import { TURKEY_25_QUESTIONS, TURKEY_5_PILLARS } from './turkeyCampData';
import { LESSON_TITLES } from './lessonTitles';
import { SUBJECT_META, daysBetween, todayCairo } from './triage';

export type TurkeyBranch = 'unexplored' | 'A_curious' | 'B_ambivalent' | 'C_muted';
export type AserRequestId = 'none' | 'quiet' | 'no_dinner_quiz' | 'tea_snack' | 'review_paper';
export type MissionFeedbackRating = 'just_right' | 'too_heavy' | 'too_easy' | 'confusing';

export const BACKEND_BASE_URL = 'https://cinderella-science.vercel.app';
export const QCOVERAGE_KEY = 'aser.qcoverage.v1';

// Verified exact post-Wave-2 Guiding Model question counts across all 5 study apps (387 total)
export const SUBJECT_QUESTION_TOTALS: Record<SubjectId, number> = {
  arabic: 72,
  social: 62,
  english: 73,
  math: 88,
  science: 92,
};

export interface PdfExamAttempt {
  id: string;
  day: string;
  time: string;
  subjectId: SubjectId;
  modelNumber: number;
  bookletPages: string;
  officialMinutes: number;
  elapsedSeconds: number;
  paceCode: 'rushed_blank' | 'rushed_partial' | 'fast_confident' | 'solid_simulation';
  paceVerdictAr: string;
  estimatedScorePct: number;
  strengthsAr: string[];
  weaknessesAr: string[];
  recommendedArchetypes: string[];
  coachFeedbackAr: string;
  parentSummaryAr: string;
  transcript: Array<{ role: 'user' | 'assistant'; text: string; time: string; viaVoice?: boolean }>;
  engine: string;
}

export interface BootcampPriorityItem {
  subjectId: SubjectId;
  archetypeId: string;
  reason: string;
  addedDay: string;
}

export interface SubjectCoverage {
  total: number;
  seen: number;
  correct: number;
  unseenLeft: number;
  repeated2x: number;
  repeated3xPlus: number;
}

export interface HelpLogEntry {
  ts: string;
  day: string;
  time: string;
  screen: string;
  category: 'question' | 'bug' | 'suggestion';
  userText: string;
  assistantReply: string;
  viaVoice?: boolean;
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

export type BehavioralEventType =
  | 'SESSION_OPEN'
  | 'TAB_VISIT'
  | 'MISSION_LAUNCH'
  | 'SUBJECT_SWAP'
  | 'MISSION_DONE'
  | 'MISSION_EARLY_EXIT'
  | 'FEEDBACK_RATED'
  | 'DISCOVERY_SAVED'
  | 'INNER_MIRROR_SAVED'
  | 'CONFIDENCE_UPDATED'
  | 'TURKEY_CARD_SKIP'
  | 'TURKEY_FEAR_OPEN'
  | 'TURKEY_Q_DRAFT'
  | 'TURKEY_PILLAR_SET'
  | 'PLAN_B_VIEW'
  | 'DOC_READY'
  | 'DOC_NOT_YET'
  | 'AUDIO_DOWNLOAD'
  | 'HELP_CHAT'
  | 'EXAM_ARENA_START'
  | 'EXAM_ARENA_SUBMIT';

export interface BehavioralEvent {
  ts: string; // ISO
  day: string; // YYYY-MM-DD Cairo
  time: string; // HH:MM Cairo
  type: BehavioralEventType;
  detail: string;
  subjectId?: SubjectId;
}

export interface InnerMirrorState {
  hopedSelfAr: string;
  fearedSelfAr: string;
  selfUtilityBridgeAr: string;
  woopIfAr: string;
  woopObstacleAr: string;
  woopThenAr: string;
  confidenceBySubject: Partial<Record<SubjectId, number>>;
  confidenceHistory: Array<{ day: string; subjectId: SubjectId; score: number }>;
  motivationType: 'autonomy' | 'goal' | 'pride' | 'pressure' | '';
  howToHelpMe: {
    helpsAr: string[];
    blocksAr: string[];
    customNoteAr: string;
  };
}

export interface TurkeyCampState {
  pillarScores: Record<'file' | 'quran' | 'knowledge' | 'awareness' | 'voice', 0 | 1 | 2>;
  questionDrafts: Record<string, string>;
  completedWeeks: number[];
  graduateQuestions: string[];
}

export interface PivotGateProposal {
  id: string;
  gateLabel: string;
  titleAr: string;
  reasonAr: string;
  actionLabelEn: string;
  applyKey: 'default_2min' | 'calm_tone' | 'consolidation_mode';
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
  innerMirror: InnerMirrorState;
  turkeyCamp: TurkeyCampState;
  behavioralLog: BehavioralEvent[];
  helpLog: HelpLogEntry[];
  pdfExams: PdfExamAttempt[];
  bootcampPriorityQueue: BootcampPriorityItem[];
  dismissedGateIds: string[];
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
      doAr: 'المعسكر المغلق شغّال — فكّره بهدوء يفتح جولة دقيقتين بس دلوقتي (2-Min Quick Start) لكسر الكسل بدون توتر.',
      stopAr: 'ممنوع اللوم أو التهديد أو المقارنة — جملة هادية واحدة تكفي عشان يبدأ بنفسه.',
    },
    {
      doAr: 'اسأله بهدوء: «تحب نبدأ بأي مادة النهارده من الـ ٨ جولات؟» وخليه هو يختار أول جولة.',
      stopAr: 'ممنوع التذكير بمجهود التطبيقات أو المحاضرات الطويلة.',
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
    innerMirror: {
      hopedSelfAr: '',
      fearedSelfAr: '',
      selfUtilityBridgeAr: '',
      woopIfAr: '',
      woopObstacleAr: '',
      woopThenAr: '',
      confidenceBySubject: {},
      confidenceHistory: [],
      motivationType: '',
      howToHelpMe: {
        helpsAr: [],
        blocksAr: [],
        customNoteAr: '',
      },
    },
    turkeyCamp: {
      pillarScores: {
        file: 0,
        quran: 0,
        knowledge: 0,
        awareness: 0,
        voice: 0,
      },
      questionDrafts: {},
      completedWeeks: [],
      graduateQuestions: [],
    },
    behavioralLog: [],
    helpLog: [],
    pdfExams: [],
    bootcampPriorityQueue: [],
    dismissedGateIds: [],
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
      innerMirror: {
        ...base.innerMirror,
        ...(parsed.innerMirror ?? {}),
        confidenceBySubject: { ...(parsed.innerMirror?.confidenceBySubject ?? {}) },
        confidenceHistory: Array.isArray(parsed.innerMirror?.confidenceHistory)
          ? parsed.innerMirror.confidenceHistory
          : [],
        howToHelpMe: {
          helpsAr: Array.isArray(parsed.innerMirror?.howToHelpMe?.helpsAr)
            ? parsed.innerMirror.howToHelpMe.helpsAr
            : [],
          blocksAr: Array.isArray(parsed.innerMirror?.howToHelpMe?.blocksAr)
            ? parsed.innerMirror.howToHelpMe.blocksAr
            : [],
          customNoteAr: parsed.innerMirror?.howToHelpMe?.customNoteAr ?? '',
        },
      },
      turkeyCamp: {
        pillarScores: {
          ...base.turkeyCamp.pillarScores,
          ...(parsed.turkeyCamp?.pillarScores ?? {}),
        },
        questionDrafts: { ...(parsed.turkeyCamp?.questionDrafts ?? {}) },
        completedWeeks: Array.isArray(parsed.turkeyCamp?.completedWeeks)
          ? parsed.turkeyCamp.completedWeeks
          : [],
        graduateQuestions: Array.isArray(parsed.turkeyCamp?.graduateQuestions)
          ? parsed.turkeyCamp.graduateQuestions
          : [],
      },
      behavioralLog: Array.isArray(parsed.behavioralLog) ? parsed.behavioralLog : [],
      helpLog: Array.isArray(parsed.helpLog) ? parsed.helpLog : [],
      pdfExams: Array.isArray(parsed.pdfExams) ? parsed.pdfExams : [],
      bootcampPriorityQueue: Array.isArray(parsed.bootcampPriorityQueue)
        ? parsed.bootcampPriorityQueue
        : [],
      dismissedGateIds: Array.isArray(parsed.dismissedGateIds) ? parsed.dismissedGateIds : [],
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

export function timeNowCairo(): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Cairo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(11, 16);
  }
}

export function appendBehavioralEvent(
  state: HubState,
  type: BehavioralEventType,
  detail: string,
  subjectId?: SubjectId,
): HubState {
  const entry: BehavioralEvent = {
    ts: new Date().toISOString(),
    day: todayCairo(),
    time: timeNowCairo(),
    type,
    detail,
    ...(subjectId ? { subjectId } : {}),
  };
  const nextLog = [...state.behavioralLog, entry].slice(-120);
  return { ...state, behavioralLog: nextLog };
}

/** Auto-compute Turkey File Pillar (0..2) from real Docs Ready count + total 5-Pillar Readiness /10. */
export function computeTurkeyReadiness(state: HubState): {
  fileScore: 0 | 1 | 2;
  totalScore: number;
  maxScore: 10;
  pillarScores: Record<'file' | 'quran' | 'knowledge' | 'awareness' | 'voice', 0 | 1 | 2>;
} {
  const ready = state.docsState.readyIds.length;
  const fileScore: 0 | 1 | 2 = ready >= 8 ? 2 : ready >= 4 ? 1 : 0;
  const pillarScores = {
    ...state.turkeyCamp.pillarScores,
    file: fileScore,
  };
  const totalScore =
    pillarScores.file +
    pillarScores.quran +
    pillarScores.knowledge +
    pillarScores.awareness +
    pillarScores.voice;
  return { fileScore, totalScore, maxScore: 10, pillarScores };
}

/** Stage-2 Living Adaptive Pivot Gates (Day 3 / Day 7 / Day 14) with 1-tap Member-Check. */
export function evaluatePivotGates(state: HubState, today: string): PivotGateProposal | null {
  const dismissed = new Set(state.dismissedGateIds);
  const daysSince = Math.max(0, daysBetween(state.firstLaunchDay, today));
  const completedCount = state.events.filter((e) => e.blocksCompleted > 0).length;
  const earlyExits = state.events.filter((e) => e.exit === 'early' && e.durationSec < 180).length;

  if (daysSince >= 2 && (completedCount < 2 || earlyExits >= 2) && state.ui.defaultBlockMin !== 2 && !dismissed.has('gate_day3_2min')) {
    return {
      id: 'gate_day3_2min',
      gateLabel: 'Day 3 Adaptive Gate',
      titleAr: 'نخلّي البداية السريعة (دقيقتين) هي الافتراضية؟',
      reasonAr: 'لاحظنا إن الدخول لدرس ١٢ دقيقة كان تقيل شوية في البداية — البداية السريعة دقيقتين بتكسر الحاجز فوراً.',
      actionLabelEn: 'Spot On · Use 2-Min Start',
      applyKey: 'default_2min',
    };
  }

  const mathSciEvents = state.events.filter((e) => e.subjectId === 'math' || e.subjectId === 'science');
  const mathSciStalls = mathSciEvents.filter((e) => e.stalledCount > 0).length;
  if (
    daysSince >= 6 &&
    mathSciEvents.length >= 3 &&
    mathSciStalls / mathSciEvents.length >= 0.4 &&
    state.ui.tone !== 'calm' &&
    !dismissed.has('gate_day7_calm')
  ) {
    return {
      id: 'gate_day7_calm',
      gateLabel: 'Day 7 Adaptive Gate',
      titleAr: 'نفعل الشرح الهادي والجسر العربي في Math وScience؟',
      reasonAr: 'استخدمت التلميحات في أكتر من ٤٠٪ من جلسات Math وScience — الشرح الهادي خطوة بخطوة هيسهّل عليك الدرجات.',
      actionLabelEn: 'Spot On · Calm Mode',
      applyKey: 'calm_tone',
    };
  }

  if (today >= '2027-01-09' && !dismissed.has('gate_day14_consolidate')) {
    return {
      id: 'gate_day14_consolidate',
      gateLabel: 'Day 14 Exam Sprint Gate',
      titleAr: 'وقت تثبيت الدروس الصفراء والخضراء قبل الامتحانات!',
      reasonAr: 'فاضل أسبوع على أول امتحان — الأولوية دلوقتي نعيد مراجعة الدروس اللي بدأتها بعد ٤٨ ساعة عشان تثبت في الامتحان.',
      actionLabelEn: 'Got It',
      applyKey: 'consolidation_mode',
    };
  }
  return null;
}

/** Synthesize real behavioral insights from Aser's interaction log (Behavior outranks self-report!). */
export function summarizeBehavioralPatterns(log: BehavioralEvent[], state: HubState): string[] {
  if (log.length === 0) {
    return ['  • لم يُسجل نشاط سلوكي كافٍ بعد — ستظهر الأنماط السلوكية تلقائياً مع أول تفاعل.'];
  }

  const hours = log.map((e) => Number(e.time.slice(0, 2))).filter((h) => !Number.isNaN(h));
  const buckets = { صباحاً: 0, عصراً: 0, مساءً: 0, ليلاً: 0 };
  for (const h of hours) {
    if (h >= 6 && h < 12) buckets['صباحاً'] += 1;
    else if (h >= 12 && h < 17) buckets['عصراً'] += 1;
    else if (h >= 17 && h < 22) buckets['مساءً'] += 1;
    else buckets['ليلاً'] += 1;
  }
  const topWindow = Object.entries(buckets).sort((a, b) => b[1] - a[1])[0];

  const swaps = log.filter((e) => e.type === 'SUBJECT_SWAP');
  const launches = log.filter((e) => e.type === 'MISSION_LAUNCH');
  const quickLaunches = launches.filter((e) => e.detail.includes('2m')).length;
  const turkeyEngagements = log.filter(
    (e) => e.type === 'TURKEY_FEAR_OPEN' || e.type === 'TURKEY_Q_DRAFT' || e.type === 'TURKEY_PILLAR_SET',
  ).length;
  const turkeySkips = log.filter((e) => e.type === 'TURKEY_CARD_SKIP').length;
  const planBViews = log.filter((e) => e.type === 'PLAN_B_VIEW').length;

  const tabVisits: Record<string, number> = {};
  for (const e of log.filter((x) => x.type === 'TAB_VISIT')) {
    tabVisits[e.detail] = (tabVisits[e.detail] ?? 0) + 1;
  }
  const topTab = Object.entries(tabVisits).sort((a, b) => b[1] - a[1])[0];

  const lines: string[] = [
    `  • وقت النشاط المفضل لآسر: ${topWindow[0]} (${topWindow[1]} تفاعل) — أفضل توقيت لتشجيعه بصمت بدون ضغط.`,
    `  • عدد مرات بدء المهام: ${launches.length} (منها ${quickLaunches} بداية سريعة دقيقتين) · مرات تبديل المادة (Swap): ${swaps.length}.`,
    `  • تفاعله مع ملف منحة تركيا: ${turkeyEngagements} تفاعل إيجابي (قراءة/مسودة/تقييم) مقابل ${turkeySkips} تخطي · زيارات الخطة البديلة Plan B: ${planBViews}.`,
  ];

  if (topTab) {
    lines.push(`  • أكتر شاشة قضى فيها وقتاً: ${topTab[0]} (${topTab[1]} زيارة).`);
  }
  if (swaps.length > 0) {
    lines.push(`  • آخر تبديلات المواد (إشارة تفضيل/تجنّب): ${swaps.slice(-3).map((s) => s.detail).join(' | ')}.`);
  }
  if (Object.keys(state.innerMirror.confidenceBySubject).length > 0) {
    const confStr = (['arabic', 'social', 'english', 'math', 'science'] as SubjectId[])
      .filter((s) => typeof state.innerMirror.confidenceBySubject[s] === 'number')
      .map((s) => `${SUBJECT_META[s].nameEn}=${state.innerMirror.confidenceBySubject[s]}/10`)
      .join(' · ');
    lines.push(`  • مقياس ثقة آسر الذاتية (0–10): ${confStr}`);
  }

  return lines;
}

/** Read real per-subject Guiding Model question coverage + 2x / 3x+ repetition counts. */
export function readQuestionCoverage(): Record<SubjectId, SubjectCoverage> {
  let stored: Partial<
    Record<SubjectId, { seen?: string[]; correct?: string[]; counts?: Record<string, number> }>
  > = {};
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
    const counts: Record<string, number> =
      entry?.counts && typeof entry.counts === 'object' ? entry.counts : {};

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

    let repeated2x = 0;
    let repeated3xPlus = 0;
    for (const val of Object.values(counts)) {
      if (val === 2) repeated2x += 1;
      else if (val >= 3) repeated3xPlus += 1;
    }

    const seen = Math.min(total, seenSet.size);
    const correct = Math.min(seen, correctSet.size);
    result[s] = {
      total,
      seen,
      correct,
      unseenLeft: Math.max(0, total - seen),
      repeated2x,
      repeated3xPlus,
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
  const todayLogs = state.behavioralLog.filter((e) => e.day === today);
  const verifiedBlocks = todayEvents.reduce(
    (acc, e) => acc + (e.blocksCompleted > 0 ? e.blocksCompleted : e.attempts >= 3 ? 1 : 0),
    0,
  );
  const todayPdfExams = (state.pdfExams ?? []).filter((e) => e.day === today);

  // Combine ALL real sources of subjects touched today (completed drops, launched lessons, PDF exams, behavioral log)
  const touchedSubjectSet = new Set<SubjectId>();
  for (const e of todayEvents) {
    if (e.attempts > 0 || e.blocksCompleted > 0 || e.durationSec > 10) touchedSubjectSet.add(e.subjectId);
  }
  for (const ex of todayPdfExams) {
    touchedSubjectSet.add(ex.subjectId);
  }
  for (const log of todayLogs) {
    if (log.subjectId) touchedSubjectSet.add(log.subjectId);
  }
  // If localStorage coverage already has seen questions while todayEvents is empty, surface which subjects have progress
  const subjectsWithCoverage = (['arabic', 'social', 'english', 'math', 'science'] as SubjectId[]).filter(
    (s) => coverage[s].seen > 0,
  );
  const subjects = Array.from(touchedSubjectSet);
  const launchedTodayCount = todayLogs.filter((l) => l.type === 'MISSION_LAUNCH').length;

  const totalQuestions = Object.values(coverage).reduce((acc, c) => acc + c.total, 0);
  const totalSeen = Object.values(coverage).reduce((acc, c) => acc + c.seen, 0);
  const totalCorrect = Object.values(coverage).reduce((acc, c) => acc + c.correct, 0);
  const readyDocs = state.docsState.readyIds.length;

  const rhythm: 'rest' | 'light' | 'solid' =
    verifiedBlocks >= 6 || (verifiedBlocks >= 4 && todayPdfExams.length >= 1)
      ? 'solid'
      : verifiedBlocks >= 1 || todayPdfExams.length >= 1 || launchedTodayCount > 0
        ? 'light'
        : 'rest';

  const rhythmLabel =
    verifiedBlocks >= 8 && todayPdfExams.length >= 2
      ? `معسكر مكتمل 🏆 (${verifiedBlocks}/8 جولة + ${todayPdfExams.length}/2 امتحان PDF)`
      : verifiedBlocks > 0 || todayPdfExams.length > 0
        ? `قيد التنفيذ (${verifiedBlocks}/8 جولة + ${todayPdfExams.length}/2 امتحان PDF)`
        : launchedTodayCount > 0
          ? `بدأ ${launchedTodayCount} جولة ولم يُسلّمها بعد (0/8 مكتملة + 0/2 امتحان)`
          : todayLogs.length > 0
            ? `فتح التطبيق (${todayLogs.length} تفاعل) ولم يبدأ جولة مكتملة بعد (0/8)`
            : 'لم يبدأ جولات المعسكر بعد (0/8 جولة + 0/2 امتحان)';

  const subjectLine =
    subjects.length > 0
      ? subjects.map((s) => SUBJECT_META[s].nameAr).join(' · ')
      : subjectsWithCoverage.length > 0
        ? `مواد لها أسئلة محلولة بالرصيد: ${subjectsWithCoverage.map((s) => SUBJECT_META[s].nameAr).join(' · ')}`
        : 'لم تُفتح مادة اليوم بعد';

  const reqObj = ASER_REQUEST_CHIPS.find((c) => c.id === state.briefRequest) ?? ASER_REQUEST_CHIPS[0];
  const dayNum = Number(today.slice(-2)) || 1;
  const cuePair = FATHER_CUES[rhythm][dayNum % FATHER_CUES[rhythm].length];

  const lines: [string, string, string, string, string] = [
    `1) المعسكر المغلق: ${rhythmLabel} · النماذج: ${totalSeen}/${totalQuestions} سؤال (صح ${totalCorrect})`,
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
  const totalRep2x = subjects.reduce((acc, s) => acc + coverage[s].repeated2x, 0);
  const totalRep3x = subjects.reduce((acc, s) => acc + coverage[s].repeated3xPlus, 0);
  const totalPct = Math.round((totalSeen / Math.max(1, totalQuestions)) * 100);

  const covLines = subjects.map((s) => {
    const c = coverage[s];
    const pct = Math.round((c.seen / Math.max(1, c.total)) * 100);
    const blocks = state.blocksBySubject[s] ?? 0;
    return `  • ${SUBJECT_META[s].nameAr} (${SUBJECT_META[s].nameEn}): شاف ${c.seen}/${c.total} (${pct}%) | صح ${c.correct} | متبقي ${c.unseenLeft} | تكرار ٢×=${c.repeated2x} | تكرار ٣×+=${c.repeated3xPlus} | دروس ${blocks}`;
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

  const turkeyReadiness = computeTurkeyReadiness(state);
  const draftedQs = Object.entries(state.turkeyCamp.questionDrafts).filter(([, v]) => v.trim().length > 0);
  const behavioralInsights = summarizeBehavioralPatterns(state.behavioralLog, state);
  const recentLogLines = state.behavioralLog
    .slice()
    .reverse()
    .map((e) => `  [${e.day} ${e.time}] ${e.type}: ${e.detail}`);

  const pdfExams = state.pdfExams ?? [];
  const todayEventsAll = state.events.filter((e) => e.day === today);
  const todayRoundsDone = todayEventsAll.reduce(
    (acc, e) => acc + (e.blocksCompleted > 0 ? e.blocksCompleted : e.attempts >= 3 ? 1 : 0),
    0,
  );
  const todayExamsDone = pdfExams.filter((e) => e.day === today).length;
  const totalRep2Plus = totalRep2x + totalRep3x;
  const p2Pct = Math.round((totalRep2Plus / Math.max(1, totalQuestions)) * 100);
  const p3Pct = Math.round((totalRep3x / Math.max(1, totalQuestions)) * 100);
  const examLogLines =
    pdfExams.length > 0
      ? pdfExams
          .slice(-8)
          .reverse()
          .flatMap((ex) => {
            const mins = Math.max(1, Math.round(ex.elapsedSeconds / 60));
            const weakStr = ex.weaknessesAr.length ? ex.weaknessesAr.join(' | ') : 'لا توجد نقاط حرجة';
            const recStr = ex.recommendedArchetypes.length ? ex.recommendedArchetypes.join(', ') : 'لا يوجد';
            const userLines = ex.transcript
              .filter((m) => m.role === 'user')
              .map((m) => `       - [${m.time}${m.viaVoice ? '/VOICE' : ''}] ${m.text.slice(0, 140)}`);
            return [
              `  • [${ex.day} ${ex.time}] ${SUBJECT_META[ex.subjectId].nameAr} — نموذج ${ex.modelNumber} (${ex.bookletPages})`,
              `     ↳ الزمن: ${mins} دقيقة من ${ex.officialMinutes} د · التقييم التقديري: ~${ex.estimatedScorePct}%`,
              `     ↳ تشخيص الانضباط: ${ex.paceVerdictAr}`,
              `     ↳ ملخص الوالد: ${ex.parentSummaryAr}`,
              `     ↳ نقاط الضعف / المتروك: ${weakStr}`,
              `     ↳ دروس أضيفت تلقائياً لقائمة أولوية المعسكر: ${recStr}`,
              ...(userLines.length > 0 ? [`     ↳ نص إجابات آسر:`, ...userLines.slice(0, 8)] : []),
            ];
          })
      : ['  • لم يُسلم آسر أي امتحان PDF كامل بعد (الهدف اليومي: 2 امتحان كامل بوقت اللجنة).'];

  const brief = buildFatherBrief(state, today, coverage);
  const mirror = state.innerMirror;
  const sections = [
    `🧭 SUPER ASER — التقرير الموحّد الشامل (${today})`,
    `━━━━━━━━━━━━━━━━━━`,
    `📌 ٠) ملخص اليوم السريع (٥ سطور):`,
    ...brief.lines.map((l) => `  ${l}`),
    ``,
    `📌 ٠-ب) حالة المعسكر المغلق لطريق الامتياز (٧ أيام/أسبوع):`,
    `  • جولات اليوم: ${todayRoundsDone}/8 جولة (١٢ دقيقة لكل جولة) | الامتحانات الكاملة اليوم: ${todayExamsDone}/2 امتحان PDF`,
    `  • التقدم الثلاثي (387 سؤال): الجولة ١× = ${totalPct}% | الجولة ٢× = ${p2Pct}% | الجولة ٣×+ = ${p3Pct}%`,
    `  • قائمة أولويات الضعف المحقونة تلقائياً من الامتحانات (${(state.bootcampPriorityQueue ?? []).length}): ${
      (state.bootcampPriorityQueue ?? []).length > 0
        ? (state.bootcampPriorityQueue ?? []).map((q) => `${q.subjectId}:${q.archetypeId}`).join(' · ')
        : 'لا يوجد حالياً'
    }`,
    ``,
    `📌 ٠-ج) سجل امتحانات الـ PDF الرسمية بوقت اللجنة (Exam Arena · إجمالي ${pdfExams.length}):`,
    ...examLogLines,
    ``,
    `📌 ١) خريطة ميول آسر الكاملة (٦ محاور · الجولات ${analysis.completedRoundsCount}/4):`,
    ...allInclLines,
    ``,
    `📌 ٢) مرآة الذات وبوصلة الأهداف (بكلمات آسر نفسه):`,
    `  • النسخة اللي عايز يوصلها (Possible Self +): ${mirror.hopedSelfAr || 'لم يكتبها بعد'}`,
    `  • النسخة اللي خايف منها (Possible Self -): ${mirror.fearedSelfAr || 'لم يكتبها بعد'}`,
    `  • جسر المذاكرة بهدفه بكلامه: ${mirror.selfUtilityBridgeAr || 'لم يكتبه بعد'}`,
    `  • خطة التنفيذ (WOOP If-Then): ${
      mirror.woopIfAr && mirror.woopThenAr
        ? `لو (${mirror.woopIfAr}) ← هعمل (${mirror.woopThenAr})`
        : 'لم تُبنَ بعد'
    }`,
    `  • هدف آسر (٣–٥ سنوات): ${analysis.statedGoalAr} · إنجاز ٢٠٢٧: ${analysis.win2027Ar}`,
    `  • أهم القيم: ${analysis.topValuesAr.length ? analysis.topValuesAr.join(' · ') : 'لم تُحدد بعد'}`,
    `  • أسلوب التشجيع المفضل: ${analysis.preferredStyleAr}`,
    `  • أكبر عائق للمذاكرة: ${analysis.mainBlockerAr}`,
    ``,
    `📌 ٣) كارت الشراكة مع بابا (How to Help Me — باختيار آسر):`,
    `  ✅ أكتر حاجة تساعده منك: ${
      mirror.howToHelpMe.helpsAr.length ? mirror.howToHelpMe.helpsAr.join(' · ') : analysis.fatherDirectiveDoAr
    }`,
    `  ⛔ أكتر حاجة بتقفّله: ${
      mirror.howToHelpMe.blocksAr.length ? mirror.howToHelpMe.blocksAr.join(' · ') : analysis.fatherDirectiveStopAr
    }`,
    ...(mirror.howToHelpMe.customNoteAr ? [`  💬 رسالة خاصة من آسر لبابا: ${mirror.howToHelpMe.customNoteAr}`] : []),
    ``,
    `📌 ٤) ملف ومعسكر منحة تركيا ٢٠٢٧ (الجاهزية: ${turkeyReadiness.totalScore}/10 · الهدف ≥ 8/10):`,
    `  • الموقف الحالي: ${stanceLabels[state.tier2.turkeyBranch]}`,
    `  • ما يشدّه: ${analysis.turkeyAttractionAr.length ? analysis.turkeyAttractionAr.join(' · ') : 'لم يُحدد'}`,
    `  • مخاوفه: ${analysis.turkeyFearAr.length ? analysis.turkeyFearAr.join(' · ') : 'لم يُحدد'}`,
    `  • محاور الجاهزية الخمسة: ${TURKEY_5_PILLARS.map((p) => `${p.titleEn}=${turkeyReadiness.pillarScores[p.id]}/2`).join(' | ')}`,
    `  • أسئلة المقابلة اللي كتب لها مسودة: ${draftedQs.length}/${TURKEY_25_QUESTIONS.length}`,
    ...(draftedQs.length > 0
      ? draftedQs.slice(0, 4).map(([qid, txt]) => {
          const qObj = TURKEY_25_QUESTIONS.find((q) => q.id === qid);
          return `     ↳ س${qObj?.num ?? qid}: ${txt.slice(0, 90)}`;
        })
      : []),
    ...(state.turkeyCamp.graduateQuestions.length > 0
      ? [`  • أسئلة آسر لخريج المنحة: ${state.turkeyCamp.graduateQuestions.join(' | ')}`]
      : []),
    `  • جسر الإقناع التكيفي: ${analysis.personalizedTurkeyBridgeAr}`,
    ``,
    `📌 ٥) التفسير السلوكي التلقائي لتفاعلات آسر (السلوك أهم من الاستبيان):`,
    ...behavioralInsights,
    ``,
    `📌 ٦) تغطية النماذج الاسترشادية (${totalSeen}/${totalQuestions} سؤال = ${totalPct}% · صح ${totalCorrect} · متبقي ${totalUnseen} · تكرار ٢×=${totalRep2x} · تكرار ٣×+=${totalRep3x}):`,
    ...covLines,
    `  • أيام المذاكرة النشطة: ${state.activeDays.length} يوم · إجمالي وقت المذاكرة: ${totalMinutes} دقيقة`,
    `  • تقييم الـ ٥ ثواني: مناسب=${fbCounts.just_right} | تقيل=${fbCounts.too_heavy} | سهل=${fbCounts.too_easy} | محتاج توضيح=${fbCounts.confusing}`,
    ...(recentLessons.length > 0
      ? [``, `📌 ٧) آخر الدروس المفتوحة:`, ...recentLessons]
      : [``, `📌 ٧) آخر الدروس: لم يبدأ درساً بعد.`]),
    ``,
    `📌 ٨) مستندات منحة تركيا (${readyDocs.length}/${TDV_DOCUMENTS.length} جاهز):`,
    `  ✅ الجاهزة: ${readyDocs.length ? readyDocs.map((d) => d.titleAr).join(' | ') : 'لا يوجد بعد'}`,
    `  ⏳ المتبقية: ${pendingDocs.length ? pendingDocs.map((d) => d.titleAr).join(' | ') : 'اكتمل الملف ✓'}`,
    ``,
    `📌 ٩) سجل التفاعلات السلوكية الزمني الكامل (${recentLogLines.length} حدث — Behavioral Log):`,
    ...(recentLogLines.length > 0 ? recentLogLines : ['  • لا توجد أحداث مسجلة بعد.']),
    ``,
    `📌 ١٠) سجل المساعدة والشكاوى والمقترحات (${state.helpLog.length} رسالة — Help & Feedback Log):`,
    ...(state.helpLog.length > 0
      ? state.helpLog
          .slice()
          .reverse()
          .map(
            (h) =>
              `  [${h.day} ${h.time}] (${h.category.toUpperCase()}${h.viaVoice ? '/VOICE' : ''} @ ${h.screen}) س: ${h.userText}\n     ↳ ج: ${h.assistantReply}`,
          )
      : ['  • لا توجد رسائل مساعدة أو شكاوى أو مقترحات مسجلة بعد.']),
    ``,
    `📌 ١١) إجابات الجولة الأولى بالتفصيل:`,
    ...r1Lines,
    ``,
    `━━━━━━━━━━━━━━━━━━`,
    `=== STRUCTURED JSON SNAPSHOT (FOR AI CYCLE EVOLUTION) ===`,
    JSON.stringify(
      {
        day: today,
        rev: state.sync.rev,
        lastMsgCode: state.sync.lastMsgCode,
        turkeyBranch: state.tier2.turkeyBranch,
        turkeyReadiness: turkeyReadiness.pillarScores,
        discoveryRounds: state.tier2.discovery.completedRounds,
        topInclinations: analysis.allInclinations.map((i) => ({ key: i.key, pct: i.pct })),
        confidence: state.innerMirror.confidenceBySubject,
        coverage,
        docsReady: state.docsState.readyIds,
        feedbackCounts: fbCounts,
        helpLogCount: state.helpLog.length,
        pdfExamsCount: (state.pdfExams ?? []).length,
        bootcampPriorityQueue: state.bootcampPriorityQueue ?? [],
        totalEvents: state.behavioralLog.length,
      },
      null,
      2,
    ),
  ];

  return sections.join('\n');
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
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
  caption?: string,
): Promise<{ ok: boolean; msgCode?: string; delivered?: string; reason?: string; error?: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${BACKEND_BASE_URL}/api/parent-brief`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, text, meta, msgCode, caption }),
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
  options?: { sendInstant?: boolean; includeCycleAnalysis?: boolean; keepalive?: boolean },
): Promise<{ ok: boolean; msgCode: string; instantSent: boolean; cloudSaved: boolean; reason?: string }> {
  const today = todayCairo();
  const rev = Math.max(1, state.sync.rev);
  const msgCode = makeMsgCode(today, rev);
  const coverage = readQuestionCoverage();
  const analysis = analyzeAserProfile(state.tier2.discovery, state.blocksBySubject);
  const brief = buildFatherBrief(state, today, coverage);
  const cycleAnalysisText = buildFullCycleAnalysisReport(state, analysis, coverage, today);

  const todayEvents = state.events.filter((e) => e.day === today);
  const todayRoundsDone = todayEvents.reduce(
    (acc, e) => acc + (e.blocksCompleted > 0 ? e.blocksCompleted : e.attempts >= 3 ? 1 : 0),
    0,
  );
  const todayExamsDone = (state.pdfExams ?? []).filter((e) => e.day === today).length;
  const behavioralEventsToday = state.behavioralLog.filter((e) => e.day === today).length;

  const vals = Object.values(coverage);
  const meta = {
    totalSeen: vals.reduce((a, b) => a + b.seen, 0),
    totalQuestions: vals.reduce((a, b) => a + b.total, 0),
    totalCorrect: vals.reduce((a, b) => a + b.correct, 0),
    todayRoundsDone,
    todayRoundsTarget: 8,
    todayExamsDone,
    todayExamsTarget: 2,
    behavioralEventsToday,
    docsReady: state.docsState.readyIds.length,
    docsTotal: TDV_DOCUMENTS.length,
    discoveryRounds: state.tier2.discovery.completedRounds.length,
  };

  const payloadStr = JSON.stringify({
    msgCode,
    rev,
    day: today,
    trigger,
    dailyBriefText: brief.plainText,
    cycleAnalysisText,
    sendInstant: options?.sendInstant ?? true,
    includeCycleAnalysis: options?.includeCycleAnalysis ?? true,
    meta,
  });

  // When navigating away (launchMission / pagehide), keepalive ensures the browser finishes the POST
  if (options?.keepalive) {
    try {
      const res = await fetch(`${BACKEND_BASE_URL}/api/aser-sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payloadStr,
        keepalive: true,
      });
      return { ok: res.ok, msgCode, instantSent: Boolean(options?.sendInstant && res.ok), cloudSaved: res.ok };
    } catch {
      return { ok: false, msgCode, instantSent: false, cloudSaved: false, reason: 'NETWORK_ERROR' };
    }
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${BACKEND_BASE_URL}/api/aser-sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payloadStr,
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
