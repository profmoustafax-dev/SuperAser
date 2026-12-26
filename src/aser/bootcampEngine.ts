// Closed-Camp Distinction Bootcamp Engine (7/7 Days: 8 Tactical Rounds + 2 Official Timed PDF Exams / Day)
import type { SubjectId } from './contract';
import { SUBJECT_META, daysBetween, pickBestForSubject, pickNextDrop, type TriageItem } from './triage';
import type { HubState, PdfExamAttempt, SubjectCoverage } from './hubStore';

export const BOOTCAMP_CONFIG = {
  BASE_DAILY_ROUNDS: 8,
  MAX_DAILY_ROUNDS: 10,
  DAILY_EXAMS_TARGET: 2,
  PHASE1_START: '2026-12-27',
  PHASE1_END: '2027-01-05', // 10 days -> 100% 1x sweep of all 387 MOE Guiding Model questions
  PHASE2_START: '2027-01-06',
  PHASE2_END: '2027-01-10', // 5 days -> 2x mastery sweep
  PHASE3_START: '2027-01-11',
  PHASE3_END: '2027-01-13', // 3 days -> 3x distinction & sealed exam mirror
  EXAM_START: '2027-01-14',
  DAILY_SUBJECT_TARGETS: {
    arabic: 2,
    math: 2,
    science: 2,
    english: 1,
    social: 1,
  } as Record<SubjectId, number>,
};

export interface OfficialModelSpec {
  subjectId: SubjectId;
  modelNumber: number;
  officialMinutes: number;
  bookletPages: string;
  labelAr: string;
}

export interface SubjectPdfCatalog {
  subjectId: SubjectId;
  officialMinutes: number;
  modelNumbers: number[];
  bookletRange: string;
  getPages: (modelNumber: number) => string;
}

const MATH_MODELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14];

export const OFFICIAL_PDF_CATALOG: Record<SubjectId, SubjectPdfCatalog> = {
  arabic: {
    subjectId: 'arabic',
    officialMinutes: 150,
    modelNumbers: Array.from({ length: 15 }, (_, i) => i + 1),
    bookletRange: 'p.5–34',
    getPages: (n) => `ص ${3 + 2 * n}–${4 + 2 * n}`,
  },
  english: {
    subjectId: 'english',
    officialMinutes: 120,
    modelNumbers: Array.from({ length: 14 }, (_, i) => i + 1),
    bookletRange: 'p.35–62',
    getPages: (n) => `p.${33 + 2 * n}–${34 + 2 * n}`,
  },
  math: {
    subjectId: 'math',
    officialMinutes: 120,
    modelNumbers: MATH_MODELS,
    bookletRange: 'p.91–116',
    getPages: (n) => {
      const idx = Math.max(0, MATH_MODELS.indexOf(n));
      return `p.${91 + 2 * idx}–${92 + 2 * idx}`;
    },
  },
  science: {
    subjectId: 'science',
    officialMinutes: 120,
    modelNumbers: Array.from({ length: 12 }, (_, i) => i + 1),
    bookletRange: 'p.150–181',
    getPages: (n) => {
      const start = Math.min(179, 150 + Math.floor((n - 1) * 2.6));
      const end = Math.min(181, start + 2);
      return `p.${start}–${end}`;
    },
  },
  social: {
    subjectId: 'social',
    officialMinutes: 120,
    modelNumbers: Array.from({ length: 13 }, (_, i) => i + 1),
    bookletRange: 'p.182–212',
    getPages: (n) => {
      const start = Math.min(210, 182 + Math.floor((n - 1) * 2.35));
      const end = Math.min(212, start + 2);
      return `ص ${start}–${end}`;
    },
  },
};

export function getOfficialModelSpec(subjectId: SubjectId, modelNumber: number): OfficialModelSpec {
  const cat = OFFICIAL_PDF_CATALOG[subjectId];
  const validNum = cat.modelNumbers.includes(modelNumber) ? modelNumber : cat.modelNumbers[0];
  const bookletPages = cat.getPages(validNum);
  return {
    subjectId,
    modelNumber: validNum,
    officialMinutes: cat.officialMinutes,
    bookletPages,
    labelAr: `${SUBJECT_META[subjectId].nameAr} · نموذج ${validNum} (${bookletPages})`,
  };
}

// Balanced 5-day rotation so every subject gets repeated full official timed PDF exams before Jan 14
const EXAM_PAIR_ROTATION: Array<[SubjectId, SubjectId]> = [
  ['arabic', 'math'],
  ['science', 'english'],
  ['social', 'math'],
  ['arabic', 'science'],
  ['english', 'social'],
];

export interface AssignedDailyExam {
  slot: 1 | 2;
  spec: OfficialModelSpec;
  doneToday: boolean;
  attemptToday?: PdfExamAttempt;
}

export function getNextUnseenModelForSubject(
  subjectId: SubjectId,
  pdfExams: PdfExamAttempt[],
): OfficialModelSpec {
  const cat = OFFICIAL_PDF_CATALOG[subjectId];
  const taken = new Set(pdfExams.filter((e) => e.subjectId === subjectId).map((e) => e.modelNumber));
  const nextNum =
    cat.modelNumbers.find((m) => !taken.has(m)) ??
    cat.modelNumbers[pdfExams.filter((e) => e.subjectId === subjectId).length % cat.modelNumbers.length];
  return getOfficialModelSpec(subjectId, nextNum);
}

export function getDailyAssignedExams(today: string, pdfExams: PdfExamAttempt[]): AssignedDailyExam[] {
  const daySerial = Math.max(0, Math.floor(Date.parse(today) / 86_400_000));
  const pair = EXAM_PAIR_ROTATION[daySerial % EXAM_PAIR_ROTATION.length];
  const todaysExams = pdfExams.filter((e) => e.day === today);

  return pair.map((subjectId, idx) => {
    const attemptToday = todaysExams.find((e) => e.subjectId === subjectId);
    const spec = attemptToday
      ? getOfficialModelSpec(subjectId, attemptToday.modelNumber)
      : getNextUnseenModelForSubject(subjectId, pdfExams);
    return {
      slot: (idx + 1) as 1 | 2,
      spec,
      doneToday: Boolean(attemptToday),
      attemptToday,
    };
  });
}

export interface SubjectQuotaRow {
  subjectId: SubjectId;
  done: number;
  target: number;
}

export interface BootcampStatus {
  phase: 1 | 2 | 3;
  phaseLabelEn: string;
  phaseTitleAr: string;
  dayInPhase: number;
  totalPhaseDays: number;
  daysUntilExams: number;
  todayRoundsDone: number;
  todayRoundsTarget: number;
  isCatchUpActive: boolean;
  catchUpNoteAr: string | null;
  todayExamsDone: number;
  todayExamsTarget: number;
  totalExamsCompleted: number;
  todaySubjectQuotas: SubjectQuotaRow[];
  assignedDailyExams: AssignedDailyExam[];
  phase1Pct: number; // % of 387 questions seen >= 1x
  phase2Pct: number; // % of 387 questions repeated >= 2x (or correct)
  phase3Pct: number; // % of 387 questions repeated >= 3x+
  totalQuestions: number;
  totalSeen: number;
  totalUnseen: number;
  projectedFinishNoteAr: string;
  isDailyBootcampCleared: boolean;
}

export function getBootcampStatus(
  state: HubState,
  coverage: Record<SubjectId, SubjectCoverage>,
  today: string,
): BootcampStatus {
  const subjects: SubjectId[] = ['arabic', 'math', 'science', 'english', 'social'];

  // Determine Bootcamp Phase (1, 2, or 3)
  let phase: 1 | 2 | 3 = 1;
  let dayInPhase = 1;
  let totalPhaseDays = 10;
  let phaseLabelEn = 'PHASE 1 · 1× FULL SWEEP';
  let phaseTitleAr = 'المرحلة ١ (١٠ أيام): مسح ١٠٠٪ من كل أسئلة النماذج';

  if (today <= BOOTCAMP_CONFIG.PHASE1_END) {
    phase = 1;
    totalPhaseDays = 10;
    dayInPhase = Math.min(10, Math.max(1, daysBetween(BOOTCAMP_CONFIG.PHASE1_START, today) + 1));
  } else if (today <= BOOTCAMP_CONFIG.PHASE2_END) {
    phase = 2;
    totalPhaseDays = 5;
    dayInPhase = Math.min(5, Math.max(1, daysBetween(BOOTCAMP_CONFIG.PHASE2_START, today) + 1));
    phaseLabelEn = 'PHASE 2 · 2× MASTERY';
    phaseTitleAr = 'المرحلة ٢ (٥ أيام): جولة التثبيت الثانية ٢×';
  } else {
    phase = 3;
    totalPhaseDays = 3;
    dayInPhase = Math.min(3, Math.max(1, daysBetween(BOOTCAMP_CONFIG.PHASE3_START, today) + 1));
    phaseLabelEn = 'PHASE 3 · 3× DISTINCTION';
    phaseTitleAr = 'المرحلة ٣ (٣ أيام): جولة الامتياز ٣× ومراية الامتحان';
  }

  const daysUntilExams = Math.max(0, daysBetween(today, BOOTCAMP_CONFIG.EXAM_START));

  // Count today's completed rounds (verified blocksCompleted > 0 OR genuine attempts >= 2)
  const todayEvents = state.events.filter((e) => e.day === today);
  const doneBySubToday: Record<SubjectId, number> = {
    arabic: 0,
    math: 0,
    science: 0,
    english: 0,
    social: 0,
  };
  let todayRoundsDone = 0;
  for (const ev of todayEvents) {
    const count = ev.blocksCompleted > 0 ? ev.blocksCompleted : ev.attempts >= 3 ? 1 : 0;
    if (count > 0) {
      todayRoundsDone += count;
      doneBySubToday[ev.subjectId] = (doneBySubToday[ev.subjectId] ?? 0) + count;
    }
  }

  // Coverage stats across 387 verified MOE questions
  const totalQuestions = subjects.reduce((a, s) => a + coverage[s].total, 0);
  const totalSeen = subjects.reduce((a, s) => a + coverage[s].seen, 0);
  const totalUnseen = subjects.reduce((a, s) => a + coverage[s].unseenLeft, 0);
  const totalRep2Plus = subjects.reduce(
    (a, s) => a + coverage[s].repeated2x + coverage[s].repeated3xPlus,
    0,
  );
  const totalRep3Plus = subjects.reduce((a, s) => a + coverage[s].repeated3xPlus, 0);

  const phase1Pct = Math.round((totalSeen / Math.max(1, totalQuestions)) * 100);
  const phase2Pct = Math.round((totalRep2Plus / Math.max(1, totalQuestions)) * 100);
  const phase3Pct = Math.round((totalRep3Plus / Math.max(1, totalQuestions)) * 100);

  // Adaptive catch-up calculation during Phase 1 (each round covers ~5 official questions)
  const phase1DaysLeft = Math.max(1, daysBetween(today, BOOTCAMP_CONFIG.PHASE1_END) + 1);
  const neededRoundsPerDayForPhase1 = Math.ceil(totalUnseen / (phase1DaysLeft * 5));
  let todayRoundsTarget = BOOTCAMP_CONFIG.BASE_DAILY_ROUNDS;
  let isCatchUpActive = false;
  let catchUpNoteAr: string | null = null;

  if (phase === 1 && dayInPhase >= 2 && neededRoundsPerDayForPhase1 > BOOTCAMP_CONFIG.BASE_DAILY_ROUNDS) {
    todayRoundsTarget = Math.min(BOOTCAMP_CONFIG.MAX_DAILY_ROUNDS, neededRoundsPerDayForPhase1);
    isCatchUpActive = todayRoundsTarget > BOOTCAMP_CONFIG.BASE_DAILY_ROUNDS;
    if (isCatchUpActive) {
      catchUpNoteAr = `تعويض تلقائي: باقي ${totalUnseen} سؤال على ${phase1DaysLeft} يوم — رفعنا هدف النهارده لـ ${todayRoundsTarget} جولات عشان تخلص الجولة الأولى في ميعادها!`;
    }
  }

  const todaySubjectQuotas: SubjectQuotaRow[] = subjects.map((subjectId) => ({
    subjectId,
    done: doneBySubToday[subjectId] ?? 0,
    target: BOOTCAMP_CONFIG.DAILY_SUBJECT_TARGETS[subjectId],
  }));

  const pdfExams = state.pdfExams ?? [];
  const todaysExams = pdfExams.filter((e) => e.day === today);
  const todayExamsDone = todaysExams.length;
  const assignedDailyExams = getDailyAssignedExams(today, pdfExams);

  const estDaysAtPace = Math.ceil(totalUnseen / (todayRoundsTarget * 5));
  const projectedFinishNoteAr =
    totalUnseen === 0
      ? 'أنهيت ١٠٠٪ من الجولة الأولى — ركّز على ٢× و٣× والامتحانات الكاملة!'
      : `بمعدل ${todayRoundsTarget} جولات/يوم تخلّص الـ ${totalUnseen} سؤال المتبقيين في ~${estDaysAtPace} يوم.`;

  const isDailyBootcampCleared =
    todayRoundsDone >= todayRoundsTarget && todayExamsDone >= BOOTCAMP_CONFIG.DAILY_EXAMS_TARGET;

  return {
    phase,
    phaseLabelEn,
    phaseTitleAr,
    dayInPhase,
    totalPhaseDays,
    daysUntilExams,
    todayRoundsDone,
    todayRoundsTarget,
    isCatchUpActive,
    catchUpNoteAr,
    todayExamsDone,
    todayExamsTarget: BOOTCAMP_CONFIG.DAILY_EXAMS_TARGET,
    totalExamsCompleted: pdfExams.length,
    todaySubjectQuotas,
    assignedDailyExams,
    phase1Pct,
    phase2Pct,
    phase3Pct,
    totalQuestions,
    totalSeen,
    totalUnseen,
    projectedFinishNoteAr,
    isDailyBootcampCleared,
  };
}

export interface BootcampRecommendation {
  item: TriageItem;
  fromExamWeakness: boolean;
  priorityReasonAr?: string;
}

/**
 * Pick the next Bootcamp round:
 * 1) Unresolved exam-weakness lesson injected from /api/exam-grade
 * 2) Subject with remaining daily quota (avoiding repeating lastSubject back-to-back)
 * 3) Standard backward-triage fallback
 */
export function pickBootcampRound(
  state: HubState,
  items: TriageItem[],
  bootcamp: BootcampStatus,
  today: string,
  excludeSubject?: SubjectId,
): BootcampRecommendation | null {
  // 1) Exam Weakness Priority Queue first!
  const queue = state.bootcampPriorityQueue ?? [];
  for (const q of queue) {
    if (excludeSubject && q.subjectId === excludeSubject) continue;
    const match = items.find((it) => it.subject === q.subjectId && it.id === q.archetypeId);
    if (match) {
      return {
        item: match,
        fromExamWeakness: true,
        priorityReasonAr: q.reason,
      };
    }
  }

  // 2) Subjects still needing daily quota rounds today
  const pendingSubjects = bootcamp.todaySubjectQuotas
    .filter((row) => row.done < row.target && row.subjectId !== excludeSubject)
    .sort((a, b) => {
      // Deprioritize repeating the exact same subject back-to-back
      const aLast = a.subjectId === state.lastSubject ? 1 : 0;
      const bLast = b.subjectId === state.lastSubject ? 1 : 0;
      if (aLast !== bLast) return aLast - bLast;
      // Otherwise prioritize subject with larger remaining quota
      return b.target - b.done - (a.target - a.done);
    });

  for (const row of pendingSubjects) {
    const picked = pickBestForSubject(items, row.subjectId, today);
    if (picked) {
      return { item: picked, fromExamWeakness: false };
    }
  }

  // 3) Fallback to global backward triage
  const fallback = pickNextDrop(items, today, state.lastSubject, state.blocksBySubject, excludeSubject);
  return fallback ? { item: fallback, fromExamWeakness: false } : null;
}
