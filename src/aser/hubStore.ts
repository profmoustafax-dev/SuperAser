// Tier-1 + Tier-2 Local Vault Store for Super Aser v1.0 (Zero Network, 100% On-Device).
import { OUTBOX_KEY, type DropEvent, type SubjectId } from './contract';
import { SUBJECT_META, daysBetween, todayCairo } from './triage';

export type TurkeyBranch = 'unexplored' | 'A_curious' | 'B_ambivalent' | 'C_muted';
export type AserRequestId = 'none' | 'quiet' | 'no_dinner_quiz' | 'tea_snack' | 'review_paper';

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
  // Non-sensitive UI preferences (Tier 1)
  ui: {
    defaultBlockMin: 2 | 12;
    arabicBridgeDefault: boolean;
    tone: 'direct' | 'calm';
  };
  // Verified retrieval history (ingested strictly from aser.outbox.v1)
  events: DropEvent[];
  lastDayByItem: Record<string, string>; // "arabic:A06" -> "2026-12-26"
  blocksBySubject: Partial<Record<SubjectId, number>>;
  activeDays: string[]; // YYYY-MM-DD with >=1 verified block
  lastSubject: SubjectId | null;
  // Brief state (Aser previews first)
  briefRequest: AserRequestId;
  briefSentDays: string[];
  // Strictly Tier-2 Local-Only Vault (never included in Father Brief or Sanitized Snapshot)
  tier2: {
    turkeyBranch: TurkeyBranch;
    intelSkippedIds: string[];
    intelOpenedIds: string[];
    scenariosAnswered: Array<{ day: string; scenarioId: string; choiceId: string }>;
    hypotheses: Hypothesis[];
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
    factAr: 'مدارس إمام وخطيب الدولية في تركيا فيها أكتر من ٢٠٠٠ طالب دولي من ٩٧ دولة جنب طلاب أتراك متفوقين دخلوا بامتحان وطني — صداقات عابرة للقارات من أولى ثانوي.',
    tradeoffAr: 'بصراحة: العيشة وسط جنسيات وعادات مختلفة محتاجة صبر ومرونة في الأول.',
  },
  {
    id: 'ist_02',
    titleAr: 'مش مدرسة دين وبس: منهج ثانوي كامل',
    factAr: 'من تانية ثانوي بتدرس رياضيات وفيزياء وكيمياء وأحياء وتاريخ وجغرافيا بالتركي، جنب القرآن والعربي والعلوم الشرعية (٤٥ حصة أسبوعياً).',
    tradeoffAr: 'بصراحة: الأسبوع الدراسي تقيل وطويل مقارنة بالمدرسة العادية.',
  },
  {
    id: 'ist_03',
    titleAr: 'حقيقة اللغة التركية: مفيش سنة تحضيرية منفصلة',
    factAr: 'في الثانوي مفيش سنة لغة منفصلة زي الجامعة؛ أولى ثانوي نفسها فيها ٢٠ حصة تركي أسبوعياً مع دروس تقوية مسائية عشان تدخل على المواد العلمية بالتركي بسرعة.',
    tradeoffAr: 'بصراحة: أول ٦ شهور في التركي تحدي حقيقي، ومادة الأدب التركي والقرآن لازم تنجح فيهم منفردين.',
  },
  {
    id: 'ist_04',
    titleAr: 'درونز، برمجة، وكورة قدم في السكن',
    factAr: 'في المدارس دي ورش روبوتات وبرمجة، وبطولات كرة قدم درونز (Drone Football)، ومناظرات بـ١١ لغة، وكورة وتايكوندو، ومعسكرات صيف وشتاء فيها سباحة وكشافة.',
    tradeoffAr: 'بصراحة: الأنشطة بتختلف من مدينة لمدينة، والتوزيع على المدرسة بيكون بقرار الوقف مش اختيار شخصي.',
  },
  {
    id: 'ist_05',
    titleAr: 'الطريق مفتوح للهندسة والطب مش الشريعة بس',
    factAr: 'في إحصائيات الخريجين (زي مدرسة مولانا بقونية)، هندسة الكمبيوتر والميكانيكا والطب والقانون في الصدارة، ووقف الديانة عامل منحة جامعية خاصة (Mezun Akademi) لكل التخصصات لخريجي المدرسة بمجموع ≥٨٠٪.',
    tradeoffAr: 'بصراحة: مفيش مقعد طب أو هندسة محجوز تلقائياً — القبول الجامعي تنافسي ومحتاج مجموع عالي وتركي قوي.',
  },
  {
    id: 'ist_06',
    titleAr: 'تغطية كاملة وتذكرة لمصر كل صيف',
    factAr: 'المنحة بتغطي السكن الداخلي، و٣ وجبات سخنة يومياً، والكتب والزي المدرسي، والعلاج في مستشفيات متعاقدة، وتصريح الإقامة، وبدل ملابس شتوية، ومصروف شهري، وتذكرة طيران رايح جاي لمصر كل صيف.',
    tradeoffAr: 'بصراحة: رقم المصروف الشهري بيتحدد سنوياً ومش ثابت، وهو مصروف جيب مش مرتب.',
  },
  {
    id: 'ist_07',
    titleAr: 'الوجه الصريح (١): نظام السكن والموبايل',
    factAr: 'السكن الداخلي منظم جداً وفيه مذاكرة مسائية إجبارية (Etüt) مع مشرفين ومكتبة وملاعب وقاعة كمبيوتر.',
    tradeoffAr: 'بصراحة: الموبايل ممنوع جوه الفصل ووقت النوم والمذاكرة، والخروج في الويك إند بإذن ولي الأمر ومواعيد عودة صارمة.',
  },
  {
    id: 'ist_08',
    titleAr: 'الوجه الصريح (٢): الغربة وسنة إضافية',
    factAr: 'السفر في سن ١٥ سنة تجربة بتبني شخصية مستقلة بسرعة، والشهادة معتمدة في مصر وبتفتحلك اختيارات جوه وبره.',
    tradeoffAr: 'بصراحة: أول شهور الغربة وأكل المطعم مش سهلين، وكمان الثانوية التركية ٤ سنين (تخرج ~٢٠٣١). قرار محترم سواء اختارته أو لأ.',
  },
];

export interface TacticalScenario {
  id: string;
  promptAr: string;
  options: Array<{ id: string; labelAr: string }>;
}

// Optional 30-second Day 4+ transparent scenarios (max 1/day, always skippable, NO MBTI).
export const DAY4_SCENARIOS: TacticalScenario[] = [
  {
    id: 'sc_friction',
    promptAr: 'بصراحة تكتيكية: إيه أكتر حاجة بتخليك تقفل تطبيق المذاكرة أول ما تفتحه؟',
    options: [
      { id: 'too_much', labelAr: 'حجم المنهج والزراير الكتير' },
      { id: 'emi_english', labelAr: 'المصطلحات الإنجليزي في Math / Science' },
      { id: 'fear_wrong', labelAr: 'إحساس إني هغلط من أول سؤال' },
      { id: 'tired', labelAr: 'التعب أو التوقيت مش مناسب' },
    ],
  },
  {
    id: 'sc_role',
    promptAr: 'لو ماسك مشروع أو فريق من 4 أفراد (برا المدرسة خالص)، بتختار أنهي دور؟',
    options: [
      { id: 'builder', labelAr: 'أركّب وأصلّح وأشتغل بإيدي (تقني/هندسي)' },
      { id: 'strategist', labelAr: 'أخطط وأحل ألغاز وأظبط الاستراتيجية' },
      { id: 'leader', labelAr: 'أقود الفريق وأنسّق التحركات' },
      { id: 'creator', labelAr: 'أصمم شكل وحاجة مميزة بصرياً' },
    ],
  },
  {
    id: 'sc_coach_style',
    promptAr: 'لو وقفت في سؤال صعب مرتين، تحب الـ HUD يساعدك إزاي؟',
    options: [
      { id: 'direct', labelAr: 'سطر واحد مباشر للخطوة اللي بعدها' },
      { id: 'calm', labelAr: 'تلميح هادي يخليني ألقطها بنفسي' },
      { id: 'worked', labelAr: 'يفتحلي الحل المشروح فوراً عشان ما أضيعش وقت' },
    ],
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
    tier2: {
      turkeyBranch: 'unexplored',
      intelSkippedIds: [],
      intelOpenedIds: [],
      scenariosAnswered: [],
      hypotheses: [],
    },
  };
}

export function loadHubState(): HubState {
  try {
    const raw = localStorage.getItem(HUB_STATE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<HubState>;
    const base = defaultState();
    return {
      ...base,
      ...parsed,
      ui: { ...base.ui, ...(parsed.ui ?? {}) },
      tier2: { ...base.tier2, ...(parsed.tier2 ?? {}) },
    };
  } catch {
    return defaultState();
  }
}

export function saveHubState(state: HubState): void {
  localStorage.setItem(HUB_STATE_KEY, JSON.stringify(state));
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

  // Update transparent behavioral hypothesis (>=5 signals across >=10 calendar days before asking Aser)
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

  // Example behavioral hypothesis: if >=5 early exits under 8 min across >=10 calendar span, propose shorter 8-min drops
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
          'لاحظت إن 5 جلسات فاتوا وقفوا قبل 8 دقايق — تحب نخلي البداية الافتراضية Hot Drop دقيقتين بدل 12؟',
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

export function buildFatherBrief(state: HubState, today: string): {
  rhythm: 'rest' | 'light' | 'solid';
  lines: [string, string, string, string, string];
  plainText: string;
} {
  const todayEvents = state.events.filter((e) => e.day === today);
  const verifiedBlocks = todayEvents.reduce((acc, e) => acc + e.blocksCompleted, 0);
  const subjects = Array.from(new Set(todayEvents.filter((e) => e.attempts > 0).map((e) => e.subjectId)));

  const rhythm: 'rest' | 'light' | 'solid' =
    verifiedBlocks >= 2 ? 'solid' : verifiedBlocks === 1 ? 'light' : 'rest';

  const rhythmLabel =
    rhythm === 'solid'
      ? `منتظم (${verifiedBlocks} بلوك مذاكرة مكتمل)`
      : rhythm === 'light'
        ? 'بداية ذكية (بلوك واحد مكتمل)'
        : 'يوم راحة / إعادة شحن';

  const subjectLine =
    subjects.length > 0
      ? subjects.map((s) => SUBJECT_META[s].nameAr).join(' · ')
      : 'مفيش مواد اتفتحت النهارده';

  const reqObj = ASER_REQUEST_CHIPS.find((c) => c.id === state.briefRequest) ?? ASER_REQUEST_CHIPS[0];
  const dayNum = Number(today.slice(-2)) || 1;
  const cuePair = FATHER_CUES[rhythm][dayNum % FATHER_CUES[rhythm].length];

  const lines: [string, string, string, string, string] = [
    `1) الإيقاع: ${rhythmLabel}`,
    `2) المواد: ${subjectLine}`,
    `3) طلب آسر الليلة: ${reqObj.briefLine}`,
    `4) اعمل الليلة (DO): ${cuePair.doAr}`,
    `5) وقّف الليلة (STOP): ${cuePair.stopAr}`,
  ];

  const plainText = `ملخص Super Aser اليومي · ${today}\n${lines.join('\n')}`;
  return { rhythm, lines, plainText };
}

/** Sanitized v2.0 Snapshot Export: ZERO Tier-2 private data, ZERO Turkey Branch, ZERO wrong answers. */
export function buildSanitizedSnapshot(state: HubState): string {
  return JSON.stringify(
    {
      schema: 'superaser.sanitized-snapshot.v1',
      exportedAt: new Date().toISOString(),
      uiPreferences: state.ui,
      totalVerifiedBlocks: Object.values(state.blocksBySubject).reduce((a, b) => a + (b ?? 0), 0),
      blocksBySubject: state.blocksBySubject,
      activeDaysCount: state.activeDays.length,
      confirmedAdaptations: state.tier2.hypotheses
        .filter((h) => h.memberCheck === 'spot_on')
        .map((h) => ({ dimension: h.dimension, value: h.proposedValue })),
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
    },
  };
  saveHubState(next);
  return next;
}
