import React, { useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Compass,
  HelpCircle,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import {
  ISTANBUL_INTEL_CARDS,
  computeTurkeyReadiness,
  type BehavioralEventType,
  type HubState,
  type TurkeyBranch,
  type TurkeyCampState,
} from '../aser/hubStore';
import {
  BRANCH_B_FEAR_CARDS,
  PLAN_B_PATHWAYS,
  TURKEY_10_WEEK_PLAN,
  TURKEY_25_QUESTIONS,
  TURKEY_5_PILLARS,
  TURKEY_Q_GROUPS,
  type TurkeyQGroup,
} from '../aser/turkeyCampData';

export type CampView = 'lab' | 'rubric' | 'bank' | 'weeks' | 'intel';

interface Props {
  state: HubState;
  isPostExam: boolean;
  view: CampView;
  setView: (v: CampView) => void;
  onSetBranch: (branch: TurkeyBranch) => void;
  onUpdateCamp: (
    nextCamp: TurkeyCampState,
    logType: BehavioralEventType,
    logDetail: string,
    triggerSync: boolean,
  ) => void;
  onLogOnly: (type: BehavioralEventType, detail: string) => void;
  onSkipIntel: (cardId: string) => void;
  onFlash: (msg: string) => void;
}

export const TurkeyCampTab: React.FC<Props> = ({
  state,
  isPostExam,
  view,
  setView,
  onSetBranch,
  onUpdateCamp,
  onLogOnly,
  onSkipIntel,
  onFlash,
}) => {
  const [qGroup, setQGroup] = useState<TurkeyQGroup>('awareness');
  const [openFearId, setOpenFearId] = useState<string | null>(
    (state.tier2.discovery.answers.r4_fears ?? [])[0] ?? 'fear_interview',
  );
  const [gradQInput, setGradQInput] = useState('');
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>(
    state.turkeyCamp.questionDrafts,
  );

  const readiness = computeTurkeyReadiness(state);
  const userFears = new Set(state.tier2.discovery.answers.r4_fears ?? []);
  const sortedFearCards = [...BRANCH_B_FEAR_CARDS].sort(
    (a, b) => Number(userFears.has(b.fearId)) - Number(userFears.has(a.fearId)),
  );

  // Branch C Muted Respect Screen
  if (state.tier2.turkeyBranch === 'C_muted') {
    return (
      <section className="space-y-4" dir="rtl">
        <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-5 space-y-3">
          <h2 className="text-base font-bold text-white">قرارك محترم ١٠٠٪ — التركيز على مسارك في مصر</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            كروت منحة تركيا مقفولة بناءً على اختيارك. دول أقوى مسارات الأمان اللي مجموع الإعدادية بيفتحهم لك داخل مصر:
          </p>
          <div className="space-y-2">
            {PLAN_B_PATHWAYS.map((p) => (
              <div key={p.id} className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 space-y-1">
                <div className="text-xs font-bold text-emerald-300">{p.titleAr}</div>
                <div className="text-[11px] text-slate-300 leading-relaxed">{p.summaryAr}</div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onSetBranch('B_ambivalent')}
            className="w-full min-h-[42px] rounded-xl bg-[#0B0F14] border border-[#24303F] text-sky-300 text-xs font-bold"
            dir="ltr"
          >
            Re-open Turkey Explorer
          </button>
        </div>
      </section>
    );
  }

  const groupQuestions = TURKEY_25_QUESTIONS.filter((q) => q.group === qGroup);
  const draftedCount = Object.values(state.turkeyCamp.questionDrafts).filter(
    (v) => v.trim().length > 0,
  ).length;

  return (
    <section className="space-y-4">
      {/* Top Pacing & Readiness Banner */}
      <div className="rounded-2xl bg-[#131A22] border border-sky-500/40 p-4 space-y-2.5" dir="rtl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sky-300">
            <Compass className="w-4 h-4 shrink-0" />
            <h2 className="text-sm font-bold">معسكر منحة تركيا TDV 2027</h2>
          </div>
          <span
            className="font-mono-tabular text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-[#0B0F14] border border-[#24303F] text-[#F5B700]"
            dir="ltr"
          >
            {readiness.totalScore} / 10 Ready
          </span>
        </div>
        <p className="text-[11px] text-slate-300 leading-relaxed">
          {isPostExam
            ? 'امتحانات يناير خلصت! المعسكر اليومي (١٥–٢٠ دقيقة الأحد–الخميس) مفتوح بالكامل للوصول لجاهزية ≥ ٨/١٠ قبل ٢٠ مارس.'
            : 'تذكير ذهبي قبل ٢١ يناير: ٨٠٪ من تقييم المنحة أكاديمي! يعني مذاكرتك دلوقتي هي التجهيز الحقيقي، وهنا استكشاف هادي ١٠٪ بس بدون أي ضغط.'}
        </p>

        {/* Autonomy Stance Switch */}
        <div className="grid grid-cols-3 gap-1.5 pt-1" dir="ltr">
          {(
            [
              ['A_curious', 'Interested'],
              ['B_ambivalent', 'Exploring'],
              ['C_muted', 'Hide Turkey'],
            ] as Array<[TurkeyBranch, string]>
          ).map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              onClick={() => onSetBranch(val)}
              className={`min-h-[36px] rounded-lg text-[11px] font-bold border ${
                state.tier2.turkeyBranch === val
                  ? 'bg-[#F5B700] text-[#0B0F14] border-[#F5B700]'
                  : 'bg-[#0B0F14] border-[#24303F] text-slate-300'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-Section Pills (100% English) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['lab', 'Fear Lab & Plan B'],
            ['rubric', `Rubric (${readiness.totalScore}/10)`],
            ['bank', `25 Q Bank (${draftedCount}/25)`],
            ['weeks', '10-Week Plan'],
            ['intel', '8 Intel Cards'],
          ] as Array<[CampView, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setView(id);
              if (id === 'lab') onLogOnly('PLAN_B_VIEW', 'Opened Fear Lab & Plan B');
            }}
            className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition ${
              view === id
                ? 'bg-[#F5B700] text-[#0B0F14] border-[#F5B700]'
                : 'bg-[#131A22] border-[#24303F] text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ==================== 1. BRANCH B FEAR-TO-REALITY LAB + PLAN B ==================== */}
      {view === 'lab' && (
        <div className="space-y-4" dir="rtl">
          <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-[#F5B700]">
              <HelpCircle className="w-4 h-4" />
              <h3 className="text-sm font-bold">مختبر حسم المخاوف بالحقائق الموثقة</h3>
            </div>
            <p className="text-xs text-slate-400">
              مخاوفك اللي اخترتها ظاهرة في الأول — اضغط على أي خوف عشان تشوف الحقيقة الموثقة من أدلة ٢٠٢٦–٢٠٢٧ والخطوة العملية له:
            </p>

            <div className="space-y-2">
              {sortedFearCards.map((card) => {
                const isMine = userFears.has(card.fearId);
                const isOpen = openFearId === card.fearId;
                return (
                  <div
                    key={card.fearId}
                    className={`rounded-xl border overflow-hidden ${
                      isMine ? 'border-[#F5B700]/60 bg-[#0B0F14]' : 'border-[#24303F] bg-[#0B0F14]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const next = isOpen ? null : card.fearId;
                        setOpenFearId(next);
                        if (next) onLogOnly('TURKEY_FEAR_OPEN', card.titleAr);
                      }}
                      className="w-full min-h-[46px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-right"
                    >
                      <span className="text-xs font-bold text-white">{card.titleAr}</span>
                      <span className="text-[10px] font-bold text-amber-300 shrink-0" dir="ltr">
                        {isMine ? 'Your Pick · ' : ''}
                        {isOpen ? 'Hide' : 'Open'}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="px-3.5 pb-3.5 space-y-2 border-t border-[#24303F] pt-2.5 text-xs">
                        <p className="text-slate-200 leading-relaxed">{card.realityAr}</p>
                        <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/35 px-3 py-2 text-emerald-200">
                          <strong>الخطوة العملية:</strong> {card.miniStepAr}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Question for a real TDV student / graduate */}
            <div className="space-y-2 border-t border-[#24303F] pt-3">
              <div className="text-xs font-bold text-sky-300">
                سؤال حابب نسأله لطالب مصري موجود هناك فعلاً:
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={gradQInput}
                  placeholder="مثال: الموبايل مفتوح كام ساعة؟ والأكل عامل إزاي؟"
                  onChange={(e) => setGradQInput(e.target.value)}
                  className="flex-1 min-h-[46px] rounded-xl bg-[#0B0F14] border border-[#24303F] focus:border-sky-400 focus:outline-none px-3 text-base text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = gradQInput.trim();
                    if (!clean) return;
                    const nextCamp: TurkeyCampState = {
                      ...state.turkeyCamp,
                      graduateQuestions: [...state.turkeyCamp.graduateQuestions, clean].slice(-10),
                    };
                    onUpdateCamp(nextCamp, 'TURKEY_Q_DRAFT', `Grad Q: ${clean.slice(0, 50)}`, true);
                    setGradQInput('');
                    onFlash('Question saved ✓');
                  }}
                  className="min-h-[46px] px-4 rounded-xl bg-sky-500 text-[#0B0F14] font-extrabold text-xs shrink-0"
                  dir="ltr"
                >
                  Add
                </button>
              </div>
              {state.turkeyCamp.graduateQuestions.length > 0 && (
                <div className="space-y-1">
                  {state.turkeyCamp.graduateQuestions.map((gq, i) => (
                    <div
                      key={i}
                      className="text-xs text-slate-200 bg-[#0B0F14] border border-[#24303F] rounded-lg px-3 py-1.5"
                    >
                      • {gq}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Plan B — Option Armor */}
          <div className="rounded-2xl bg-[#131A22] border border-emerald-500/35 p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <h3 className="text-sm font-bold">مسار الأمان (Plan B — Option Armor)</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              عشان ما تخافش من الرفض أبداً: مجموعك العالي في تالتة إعدادي بيفتحلك بدائل عالمية وقوية داخل مصر حتى لو ما سافرتش:
            </p>
            <div className="space-y-2">
              {PLAN_B_PATHWAYS.map((p) => (
                <div key={p.id} className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{p.titleAr}</span>
                    <span className="text-[10px] font-bold text-emerald-300" dir="ltr">
                      {p.titleEn}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{p.summaryAr}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. 5-PILLAR TDV READINESS RUBRIC (/10) ==================== */}
      {view === 'rubric' && (
        <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3" dir="rtl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[#F5B700]">
              <Award className="w-4 h-4" />
              <h3 className="text-sm font-bold">مقياس الجاهزية الخماسي الرسمي (/10)</h3>
            </div>
            <span className="font-mono-tabular text-xs font-extrabold text-emerald-400" dir="ltr">
              {readiness.totalScore}/10 (Target ≥ 8)
            </span>
          </div>
          <p className="text-xs text-slate-400">
            المحور الأول بيتحسب أوتوماتيك من قائمة أوراقك الـ ٨، والـ ٤ محاور التانية بتقيّمهم مع بابا كل أسبوع:
          </p>

          <div className="space-y-3">
            {TURKEY_5_PILLARS.map((pillar) => {
              const score = readiness.pillarScores[pillar.id];
              const isAuto = pillar.id === 'file';
              return (
                <div
                  key={pillar.id}
                  className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-white">{pillar.titleAr}</div>
                      <div className="text-[10px] text-slate-400" dir="ltr">
                        {pillar.titleEn} {isAuto ? '(Auto from 8 Docs)' : ''}
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-extrabold text-[#F5B700]" dir="ltr">
                      {score} / 2
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {score === 0 ? pillar.level0Ar : score === 1 ? pillar.level1Ar : pillar.level2Ar}
                  </div>
                  {!isAuto && (
                    <div className="grid grid-cols-3 gap-1.5" dir="ltr">
                      {([0, 1, 2] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => {
                            const nextCamp: TurkeyCampState = {
                              ...state.turkeyCamp,
                              pillarScores: { ...state.turkeyCamp.pillarScores, [pillar.id]: lvl },
                            };
                            onUpdateCamp(
                              nextCamp,
                              'TURKEY_PILLAR_SET',
                              `${pillar.id}=${lvl}/2`,
                              true,
                            );
                            onFlash(`Saved ${pillar.titleEn}: ${lvl}/2`);
                          }}
                          className={`min-h-[36px] rounded-lg text-xs font-bold border ${
                            score === lvl
                              ? 'bg-[#F5B700] text-[#0B0F14] border-[#F5B700]'
                              : 'bg-[#131A22] border-[#24303F] text-slate-300'
                          }`}
                        >
                          {lvl === 0 ? '0 · Start' : lvl === 1 ? '1 · Growing' : '2 · Ready ✓'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 3. AUTHENTIC 25-QUESTION INTERVIEW BANK ==================== */}
      {view === 'bank' && (
        <div className="space-y-3" dir="rtl">
          <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-sky-300">
              <MessageSquare className="w-4 h-4" />
              <h3 className="text-sm font-bold">بنك الـ ٢٥ سؤال مقابلة (إطارات تفكير — ممنوع الحفظ!)</h3>
            </div>
            <p className="text-[11px] text-slate-400">
              اللجنة بتكشف الإجابات المحفوظة فوراً. اقرأ الهدف وعلامة الخطر واكتب نقطتين بس بأفكارك إنت.
            </p>
            <div className="flex items-center gap-1.5 overflow-x-auto pt-1" dir="ltr">
              {TURKEY_Q_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setQGroup(g.id)}
                  className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-bold whitespace-nowrap shrink-0 ${
                    qGroup === g.id
                      ? 'bg-sky-500 text-[#0B0F14] border-sky-500'
                      : 'bg-[#0B0F14] border-[#24303F] text-slate-300'
                  }`}
                >
                  {g.labelEn}
                </button>
              ))}
            </div>
          </div>

          {groupQuestions.map((q) => {
            const val = draftEdits[q.id] ?? '';
            const savedVal = state.turkeyCamp.questionDrafts[q.id] ?? '';
            const isSaved = savedVal.trim().length > 0 && savedVal === val;
            return (
              <div
                key={q.id}
                className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-bold text-white leading-snug">{q.promptAr}</h4>
                  {isSaved && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />}
                </div>
                <div className="space-y-1 text-xs">
                  <div className="text-sky-300">
                    <strong>الهدف:</strong> {q.goalAr}
                  </div>
                  <div className="text-rose-300">
                    <strong>علامة خطر:</strong> {q.redFlagAr}
                  </div>
                  <div className="text-emerald-300">
                    <strong>إطار التفكير:</strong> {q.frameworkAr}
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={val}
                  placeholder="اكتب نقطتين بكلامك إنت (بدون حفظ نصي)..."
                  onChange={(e) => setDraftEdits((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  className="w-full rounded-xl bg-[#0B0F14] border border-[#24303F] focus:border-sky-400 focus:outline-none px-3 py-2 text-base text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    const nextCamp: TurkeyCampState = {
                      ...state.turkeyCamp,
                      questionDrafts: { ...state.turkeyCamp.questionDrafts, [q.id]: val.trim() },
                    };
                    onUpdateCamp(
                      nextCamp,
                      'TURKEY_Q_DRAFT',
                      `Q${q.num}: ${val.trim().slice(0, 45)}`,
                      true,
                    );
                    onFlash(`Question ${q.num} notes saved ✓`);
                  }}
                  className="min-h-[38px] px-4 rounded-xl bg-[#F5B700] text-[#0B0F14] font-extrabold text-xs"
                  dir="ltr"
                >
                  Save Note
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== 4. 10-WEEK POST-EXAM CAMP CALENDAR ==================== */}
      {view === 'weeks' && (
        <div className="space-y-2.5" dir="rtl">
          <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-[#F5B700]">
              <Calendar className="w-4 h-4" />
              <h3 className="text-sm font-bold">خطة الـ ١٠ أسابيع بعد امتحانات يناير (٢٥ يناير – ٤ أبريل)</h3>
            </div>
            <p className="text-xs text-slate-400">
              ١٥–٢٠ دقيقة يومياً فقط (الأحد–الخميس · الجمعة والسبت راحة) متوافقة مع إجازة نص السنة ورمضان.
            </p>
          </div>

          {TURKEY_10_WEEK_PLAN.map((wk) => {
            const done = state.turkeyCamp.completedWeeks.includes(wk.week);
            return (
              <div
                key={wk.week}
                className={`rounded-2xl border p-3.5 space-y-2 ${
                  done
                    ? 'bg-emerald-500/10 border-emerald-500/45'
                    : 'bg-[#131A22] border-[#24303F]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">
                      الأسبوع {wk.week} · {wk.datesAr}
                    </div>
                    {wk.milestoneAr && (
                      <div className="text-[11px] font-bold text-[#F5B700] mt-0.5">{wk.milestoneAr}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextWeeks = done
                        ? state.turkeyCamp.completedWeeks.filter((w) => w !== wk.week)
                        : [...state.turkeyCamp.completedWeeks, wk.week];
                      onUpdateCamp(
                        { ...state.turkeyCamp, completedWeeks: nextWeeks },
                        'TURKEY_PILLAR_SET',
                        `Week ${wk.week} ${done ? 'unchecked' : 'done'}`,
                        false,
                      );
                    }}
                    className={`min-h-[34px] px-3 rounded-lg text-[11px] font-bold shrink-0 ${
                      done
                        ? 'bg-emerald-500 text-[#0B0F14]'
                        : 'bg-[#0B0F14] border border-[#24303F] text-slate-300'
                    }`}
                    dir="ltr"
                  >
                    {done ? 'Done ✓' : 'Mark Done'}
                  </button>
                </div>
                <div className="text-[11px] text-slate-300 space-y-1">
                  <div>• <strong>القرآن:</strong> {wk.quranAr}</div>
                  <div>• <strong>المعرفة:</strong> {wk.capsuleAr}</div>
                  <div>• <strong>بكلامك:</strong> {wk.ownWordsAr}</div>
                  <div>• <strong>الصوت:</strong> {wk.voiceAr}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== 5. ALL 8 HONEST ISTANBUL INTEL CARDS ==================== */}
      {view === 'intel' && (
        <div className="space-y-3" dir="rtl">
          {ISTANBUL_INTEL_CARDS.map((card, i) => {
            const skipped = state.tier2.intelSkippedIds.includes(card.id);
            return (
              <div
                key={card.id}
                className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-white">
                    {i + 1}) {card.titleAr}
                  </h4>
                  {!skipped && (
                    <button
                      type="button"
                      onClick={() => onSkipIntel(card.id)}
                      className="min-h-[32px] px-2.5 rounded-lg bg-[#0B0F14] border border-[#24303F] text-[11px] text-slate-300 font-semibold"
                      dir="ltr"
                    >
                      Skip
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{card.factAr}</p>
                <p className="text-[11px] text-amber-200/90 border-t border-[#24303F] pt-2">
                  {card.tradeoffAr}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
