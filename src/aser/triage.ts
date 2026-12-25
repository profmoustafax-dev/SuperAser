// Deterministic backward exam-date triage & Cepeda (2008) spacing engine (0 ms, zero LLM).
import type { SubjectId } from './contract';
import { readSubject } from './adapters';

export const EXAM_DATE: Record<SubjectId, string> = {
  arabic: '2027-01-16',
  social: '2027-01-17',
  english: '2027-01-18',
  math: '2027-01-20',
  science: '2027-01-21',
};

export const CERT_MARKS: Record<SubjectId, number> = {
  arabic: 40,
  social: 20,
  english: 30,
  math: 30,
  science: 20,
};

export const SUBJECT_META: Record<
  SubjectId,
  { nameEn: string; nameAr: string; examLabel: string; isEmi: boolean }
> = {
  arabic: { nameEn: 'Arabic', nameAr: 'اللغة العربية', examLabel: '16 JAN', isEmi: false },
  social: { nameEn: 'Social Studies', nameAr: 'الدراسات الاجتماعية', examLabel: '17 JAN', isEmi: false },
  english: { nameEn: 'English', nameAr: 'اللغة الإنجليزية', examLabel: '18 JAN', isEmi: false },
  math: { nameEn: 'Mathematics', nameAr: 'الرياضيات (Math)', examLabel: '20 JAN', isEmi: true },
  science: { nameEn: 'Science', nameAr: 'العلوم (Science)', examLabel: '21 JAN', isEmi: true },
};

const list = (prefix: string, w: number[]) =>
  w.map((x, i) => [`${prefix}${String(i + 1).padStart(2, '0')}`, x] as const);

// Raw per-archetype weights extracted from the 5 live Aser repos (87 archetypes total = 140 marks).
const RAW: Record<SubjectId, readonly (readonly [string, number])[]> = {
  arabic: list('A', [2.5, 2, 2, 2, 1.5, 3, 2.5, 2.5, 2.5, 2, 2, 2, 1.5, 2, 2.5, 2.5, 3, 2]),
  social: [...list('G', [1.5, 1.5, 1, 1.5, 1.5, 1, 1, 1]), ...list('H', [1.5, 1, 1, 1, 1, 1.5, 1.5, 1.5])],
  english: list('E', [2, 2, 1.5, 1.5, 1, 2, 4, 1.5, 2.5, 2.5, 2, 2, 2, 1.5, 1.5, 1, 3, 3]),
  math: list('M', [1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3]),
  science: list('S', [2.5, 2.5, 2, 2.5, 2, 2.5, 2, 2.5, 2, 2, 2, 1.5, 3, 2, 2.5, 2, 2, 2.5]),
};

export interface TriageItem {
  subject: SubjectId;
  id: string;
  marks: number;
  level: 0 | 1 | 2 | 3; // 0=untouched, 1=touched, 2=solo pass, 3=delayed pass
  lastDay: string | null; // YYYY-MM-DD
}

export function todayCairo(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

/** Cepeda et al. (2008) 10%-20% spacing heuristic: 2-4 days when far, 1 day in final week. */
export function cepedaGapDays(daysLeft: number): number {
  return daysLeft <= 7 ? 1 : Math.min(4, Math.max(2, Math.round(daysLeft * 0.15)));
}

export function buildAllItems(lastDayByKey: Record<string, string>): TriageItem[] {
  return (Object.keys(RAW) as SubjectId[]).flatMap((subject) => {
    const total = RAW[subject].reduce((s, [, w]) => s + w, 0);
    const live = readSubject(subject);
    return RAW[subject].map(([id, w]) => {
      const st = live[id];
      let level: 0 | 1 | 2 | 3 = 0;
      if (st?.delayed) level = 3;
      else if (st?.independentPass) level = 2;
      else if (st?.touched) level = 1;
      const key = `${subject}:${id}`;
      return {
        subject,
        id,
        marks: Number(((w * CERT_MARKS[subject]) / total).toFixed(2)),
        level,
        lastDay: lastDayByKey[key] ?? null,
      };
    });
  });
}

function itemUrgency(it: TriageItem, today: string): number {
  const left = daysBetween(today, EXAM_DATE[it.subject]);
  if (left <= 0 || it.level === 3) return 0;
  if (it.lastDay && daysBetween(it.lastDay, today) < cepedaGapDays(left)) return 0;
  return it.marks * [1, 0.72, 0.42, 0][it.level];
}

function subjectPriority(
  subject: SubjectId,
  today: string,
  previous: SubjectId | null,
  doneBySubject: Partial<Record<SubjectId, number>>,
): number {
  const left = daysBetween(today, EXAM_DATE[subject]);
  if (left <= 0) return 0;
  const done = doneBySubject[subject] ?? 0;
  return (
    (CERT_MARKS[subject] / (done + 1)) *
    (1 + 6 / left) *
    (left === 1 ? 4 : 1) *
    (subject === previous ? 0.6 : 1)
  );
}

/** Pick top due drop, optionally excluding one subject for the 1-alternative Swap control. */
export function pickNextDrop(
  items: TriageItem[],
  today: string,
  previous: SubjectId | null,
  doneBySubject: Partial<Record<SubjectId, number>>,
  excludeSubject?: SubjectId,
): TriageItem | null {
  let best: TriageItem | null = null;
  let bestSubScore = -1;
  let bestItemScore = -1;

  for (const it of items) {
    if (excludeSubject && it.subject === excludeSubject) continue;
    const iscore = itemUrgency(it, today);
    if (iscore <= 0) continue;
    const sscore = subjectPriority(it.subject, today, previous, doneBySubject);
    if (sscore > bestSubScore || (sscore === bestSubScore && iscore > bestItemScore)) {
      best = it;
      bestSubScore = sscore;
      bestItemScore = iscore;
    }
  }

  // Fallback if everything is inside spacing window: allow lowest-level upcoming item
  if (!best) {
    for (const it of items) {
      if (excludeSubject && it.subject === excludeSubject) continue;
      const left = daysBetween(today, EXAM_DATE[it.subject]);
      if (left <= 0) continue;
      const sscore = subjectPriority(it.subject, today, previous, doneBySubject);
      const iscore = it.marks * [1, 0.72, 0.42, 0.1][it.level];
      if (sscore > bestSubScore || (sscore === bestSubScore && iscore > bestItemScore)) {
        best = it;
        bestSubScore = sscore;
        bestItemScore = iscore;
      }
    }
  }
  return best;
}

export function pickBestForSubject(items: TriageItem[], subject: SubjectId, today: string): TriageItem | null {
  const subset = items.filter((it) => it.subject === subject);
  return pickNextDrop(subset, today, null, {});
}

export interface SectorSummary {
  subject: SubjectId;
  marks: number;
  totalItems: number;
  untouched: number;
  touched: number;
  soloPass: number;
  delayedPass: number;
  daysLeft: number;
  cepedaGap: number;
}

export function computeSectorSummaries(items: TriageItem[], today: string): SectorSummary[] {
  const order: SubjectId[] = ['arabic', 'social', 'english', 'math', 'science'];
  return order.map((subject) => {
    const sub = items.filter((i) => i.subject === subject);
    const daysLeft = Math.max(0, daysBetween(today, EXAM_DATE[subject]));
    return {
      subject,
      marks: CERT_MARKS[subject],
      totalItems: sub.length,
      untouched: sub.filter((i) => i.level === 0).length,
      touched: sub.filter((i) => i.level === 1).length,
      soloPass: sub.filter((i) => i.level === 2).length,
      delayedPass: sub.filter((i) => i.level === 3).length,
      daysLeft,
      cepedaGap: cepedaGapDays(Math.max(1, daysLeft)),
    };
  });
}
