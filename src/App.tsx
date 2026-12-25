import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Crosshair,
  ExternalLink,
  HelpCircle,
  Lock,
  RefreshCw,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { buildDropUrl, type DropEvent, type SubjectId } from './aser/contract';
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
  ASER_REQUEST_CHIPS,
  DAY4_SCENARIOS,
  ISTANBUL_INTEL_CARDS,
  buildFatherBrief,
  buildSanitizedSnapshot,
  getWeeklySafeZone,
  ingestOutbox,
  loadHubState,
  saveHubState,
  wipeTier2Vault,
  type AserRequestId,
  type HubState,
  type TurkeyBranch,
} from './aser/hubStore';

type Tab = 'today' | 'subjects' | 'prefs' | 'dad';

const POST_EXAM_UNLOCK_DAY = '2027-01-22';

function getLessonTitle(subject: SubjectId, id: string): string {
  return LESSON_TITLES[`${subject}:${id}`] ?? `${SUBJECT_META[subject].nameAr}`;
}

export default function App() {
  const [state, setState] = useState<HubState>(() => {
    const initial = loadHubState();
    return ingestOutbox(initial).next;
  });
  const [recentDrop, setRecentDrop] = useState<DropEvent | null>(null);
  const [tab, setTab] = useState<Tab>('today');
  const [swapped, setSwapped] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const today = todayCairo();

  useEffect(() => {
    const sync = () => {
      setState((prev) => {
        const { next, newlyIngested } = ingestOutbox(prev);
        if (newlyIngested.length > 0) {
          setRecentDrop(newlyIngested[newlyIngested.length - 1]);
          setTab('today');
        }
        return next;
      });
    };
    sync();
    window.addEventListener('focus', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('focus', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  const updateState = (updater: (prev: HubState) => HubState) => {
    setState((prev) => {
      const next = updater(prev);
      saveHubState(next);
      return next;
    });
  };

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const items = useMemo(() => buildAllItems(state.lastDayByItem), [state.lastDayByItem, state.events]);
  const sectors = useMemo(() => computeSectorSummaries(items, today), [items, today]);
  const primaryDrop = useMemo(
    () => pickNextDrop(items, today, state.lastSubject, state.blocksBySubject),
    [items, today, state.lastSubject, state.blocksBySubject],
  );
  const altDrop = useMemo(
    () =>
      primaryDrop
        ? pickNextDrop(items, today, state.lastSubject, state.blocksBySubject, primaryDrop.subject)
        : null,
    [items, today, state.lastSubject, state.blocksBySubject, primaryDrop],
  );
  const activeDrop = swapped && altDrop ? altDrop : primaryDrop;

  const safeZone = useMemo(() => getWeeklySafeZone(state.activeDays, today), [state.activeDays, today]);
  const brief = useMemo(() => buildFatherBrief(state, today), [state, today]);

  const daysSinceStart = Math.max(0, daysBetween(state.firstLaunchDay, today));
  const isPostExam = today >= POST_EXAM_UNLOCK_DAY;
  const closestExamDays = Math.max(
    0,
    Math.min(...Object.values(EXAM_DATE).map((d) => Math.max(0, daysBetween(today, d)))),
  );

  const nextIstanbulCard = useMemo(() => {
    if (state.tier2.turkeyBranch === 'C_muted') return null;
    const skipped = new Set(state.tier2.intelSkippedIds);
    return ISTANBUL_INTEL_CARDS.find((c) => !skipped.has(c.id)) ?? null;
  }, [state.tier2.turkeyBranch, state.tier2.intelSkippedIds]);

  const launchMission = (subject: SubjectId, archetypeId: string, blockMin = 12) => {
    const dropId = `${subject.slice(0, 2)}_${Date.now().toString(36)}`;
    const url = buildDropUrl(subject, {
      dropId,
      archetypeId,
      blockMin,
      bridge: state.ui.arabicBridgeDefault ? 'ar' : 'off',
      tone: state.ui.tone,
    });
    window.location.assign(url);
  };

  // ==================== CLEAN WELCOME SCREEN (NO JARGON, ENGLISH BUTTONS) ====================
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
              100% Private
            </span>
          </div>

          <section className="rounded-2xl bg-[#131A22] border border-[#24303F] p-5 space-y-3" dir="rtl">
            <h1 className="text-xl font-bold text-white">أهلاً يا آسر — اختصار سريع للامتحانات</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              بدل ما تحتار بين 5 تطبيقات، التطبيق ده بيفتحلك <strong className="text-[#F5B700]">مهمة واحدة بس</strong>{' '}
              في 4 صفحات بسيطة بالترتيب:
            </p>
            <div className="grid grid-cols-1 gap-2 pt-1 text-xs text-slate-200">
              <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] px-3 py-2.5">
                <strong className="text-[#F5B700]">1) الشرح والصوت:</strong> اسمع الشرح أو بص على السبورة في دقيقتين.
              </div>
              <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] px-3 py-2.5">
                <strong className="text-[#38BDF8]">2) 5 أسئلة تدريب متنوعة (5 أفكار امتحان):</strong> مع زرار تلميح وشرح فوري ليه صح أو غلط.
              </div>
              <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] px-3 py-2.5">
                <strong className="text-[#22C55E]">3) امتحان سريع (5 أسئلة):</strong> زي الامتحان بالظبط والنتيجة بعد ما تخلص الخمسة.
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-2.5" dir="rtl">
            <div className="flex items-center gap-2 text-[#38BDF8]">
              <Lock className="w-4 h-4 shrink-0" />
              <h2 className="text-sm font-bold">كل حاجة محفوظة على موبايلك بس</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              إجاباتك ودرجاتك خاصة بيك لوحدك. وفي آخر اليوم لو حبيت تبعت لبابا ملخص سريع من 5 سطور،
              أنت اللي بتشوفه وتضغط إرسال بنفسك.
            </p>
          </section>

          <button
            type="button"
            onClick={() => updateState((s) => ({ ...s, onboarded: true }))}
            className="w-full min-h-[54px] rounded-xl bg-[#F5B700] hover:bg-amber-400 text-[#0B0F14] font-extrabold text-base shadow-lg shadow-amber-500/15 active:scale-[0.99] transition"
          >
            Start Now →
          </button>
        </div>
      </div>
    );
  }

  // ==================== MAIN 4-TAB HUB (ALL ENGLISH BUTTONS, ZERO DEV JARGON) ====================
  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 tactical-grid flex flex-col">
      {/* Clean Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0B0F14]/95 backdrop-blur border-b border-[#24303F] px-4 py-3">
        <div className="max-w-[430px] mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-[#F5B700]" />
            <span className="font-mono-tabular text-xs font-bold tracking-wider text-white">
              SUPER ASER
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#131A22] border border-[#24303F] text-amber-300">
              {closestExamDays} days to exams
            </span>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="min-h-[36px] px-2.5 rounded-lg bg-[#131A22] border border-[#24303F] text-sky-300 text-xs font-semibold flex items-center gap-1"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>How to Use?</span>
            </button>
          </div>
        </div>
      </header>

      {/* How to Use? Modal */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-[400px] rounded-2xl bg-[#131A22] border border-[#24303F] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">How to Use Super Aser</h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-lg bg-[#0B0F14] border border-[#24303F] flex items-center justify-center text-slate-300"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-slate-200 leading-relaxed" dir="rtl">
              <p>
                <strong className="text-[#F5B700]">1) اضغط Start Mission:</strong> هيفتحلك أهم درس
                عليك النهارده في 4 صفحات بسيطة ورا بعض.
              </p>
              <p>
                <strong className="text-[#38BDF8]">2) امشي بالترتيب مع Next Page:</strong> اسمع الشرح
                ← حل 5 أسئلة تدريب متنوعة (5 أفكار امتحان) بالتلميحات ← حل 5 أسئلة زي الامتحان وشوف نتيجتهم في الآخر.
              </p>
              <p>
                <strong className="text-[#22C55E]">3) اضغط Finish & Return:</strong> هيرجعك هنا
                ويسجل الدرس اللي خلصته، ومش محتاج تفتح أي حاجة تانية!
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="w-full min-h-[46px] rounded-xl bg-[#F5B700] text-[#0B0F14] font-bold text-sm"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#131A22] border border-[#22C55E] text-emerald-300 text-xs font-semibold px-4 py-2 rounded-full shadow-xl">
          {toast}
        </div>
      )}

      <main className="flex-1 px-4 pt-4 pb-[calc(90px+env(safe-area-inset-bottom))]">
        <div className="max-w-[430px] mx-auto space-y-4">
          {/* ==================== TAB 1: TODAY ==================== */}
          {tab === 'today' && (
            <>
              {/* Weekly Progress Strip (human words, zero streaks) */}
              <div
                className="rounded-xl bg-[#131A22] border border-[#24303F] px-3.5 py-2.5 flex items-center justify-between"
                dir="rtl"
              >
                <span className="text-xs text-slate-300">
                  أيام المذاكرة هذا الأسبوع:{' '}
                  <strong className="text-[#22C55E]">{safeZone.activeCount} من 5</strong> (معاك يومين راحة)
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

              {/* Victory Banner when returning from a completed mission */}
              {recentDrop && (
                <section
                  className="rounded-2xl bg-[#131A22] border border-[#22C55E]/70 p-4 space-y-2"
                  dir="rtl"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[#22C55E]">
                      <CheckCircle2 className="w-5 h-5" />
                      <span className="text-sm font-bold">
                        {recentDrop.blocksCompleted > 0
                          ? 'عاش! تم تسجيل مهمتك بنجاح'
                          : 'تم حفظ تقدمك في الدرس'}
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
                  </p>
                  <p className="text-xs text-sky-300">
                    تقدر ترتاح دلوقتي وتكمل بكرة، أو تبعت الملخص لبابا من تبويب Dad Brief.
                  </p>
                </section>
              )}

              {/* Single Clean Today's Mission Card */}
              {activeDrop ? (
                <section className="rounded-2xl bg-[#131A22] border border-[#24303F] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#F5B700] bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-lg">
                      Today&apos;s Mission
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      Exam: {SUBJECT_META[activeDrop.subject].examLabel}
                    </span>
                  </div>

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

                  {/* Crystal-Clear 4-Page Flow Preview */}
                  <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 space-y-1.5 text-xs text-slate-300" dir="rtl">
                    <div className="text-[11px] font-bold text-slate-400">
                      لما تضغط Start Mission هتمشي في 4 صفحات بالترتيب:
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-amber-500/20 text-[#F5B700] text-[11px] font-bold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>اسمع الشرح وبص على السبورة (دقيقتين)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-sky-500/20 text-[#38BDF8] text-[11px] font-bold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>حل 5 أسئلة تدريب متنوعة (5 أفكار امتحان + تلميح + شرح الصح والغلط)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-[#22C55E] text-[11px] font-bold flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span>حل 5 أسئلة زي الامتحان (والنتيجة في الآخر)</span>
                    </div>
                  </div>

                  {/* Primary English Button */}
                  <button
                    type="button"
                    onClick={() => launchMission(activeDrop.subject, activeDrop.id, 12)}
                    className="w-full min-h-[54px] rounded-xl bg-[#F5B700] hover:bg-amber-400 text-[#0B0F14] font-extrabold text-base flex items-center justify-center gap-2 shadow-lg shadow-amber-500/15 active:scale-[0.99] transition"
                  >
                    <span>Start Mission</span>
                    <ExternalLink className="w-4 h-4" />
                  </button>

                  {altDrop && (
                    <button
                      type="button"
                      onClick={() => setSwapped((v) => !v)}
                      className="w-full min-h-[44px] rounded-xl bg-[#0B0F14] border border-[#24303F] text-slate-200 text-xs font-semibold flex items-center justify-center gap-2"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        Change Subject → {SUBJECT_META[swapped ? primaryDrop!.subject : altDrop.subject].nameEn}
                      </span>
                    </button>
                  )}
                </section>
              ) : (
                <section
                  className="rounded-2xl bg-[#131A22] border border-[#22C55E]/40 p-5 text-center space-y-2"
                  dir="rtl"
                >
                  <CheckCircle2 className="w-8 h-8 text-[#22C55E] mx-auto" />
                  <h2 className="text-lg font-bold text-white">كل مهام النهارده خلصت!</h2>
                  <p className="text-xs text-slate-400">
                    تقدر ترتاح أو تختار أي مادة من تبويب Subjects.
                  </p>
                </section>
              )}

              {/* Optional 10% Istanbul Curiosity Card (Skippable in 1 tap) */}
              {nextIstanbulCard && (
                <section
                  className="rounded-2xl bg-[#131A22]/85 border border-[#24303F] p-4 space-y-2.5"
                  dir="rtl"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-sky-300">
                      <Compass className="w-4 h-4" />
                      <span className="text-xs font-bold">معلومة سريعة عن تركيا (اختيارية)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateState((s) => ({
                          ...s,
                          tier2: {
                            ...s.tier2,
                            intelSkippedIds: [...s.tier2.intelSkippedIds, nextIstanbulCard.id],
                          },
                        }))
                      }
                      className="min-h-[36px] px-3 rounded-lg bg-[#0B0F14] border border-[#24303F] text-xs font-semibold text-slate-300"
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

          {/* ==================== TAB 2: SUBJECTS ==================== */}
          {tab === 'subjects' && (
            <section className="space-y-3">
              <div className="flex items-center justify-between" dir="rtl">
                <h2 className="text-base font-bold text-white">مواد الشهادة الإعدادية (5 مواد)</h2>
                <span className="text-xs text-slate-400">140 درجة</span>
              </div>

              {sectors.map((sec) => {
                const doneCount = sec.touched + sec.soloPass + sec.delayedPass;
                const pct = Math.round((doneCount / Math.max(1, sec.totalItems)) * 100);
                const bestItem = pickBestForSubject(items, sec.subject, today);
                return (
                  <div
                    key={sec.subject}
                    className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div dir="rtl">
                        <div className="text-sm font-bold text-white">
                          {SUBJECT_META[sec.subject].nameAr}
                        </div>
                        <div className="text-xs text-slate-400">
                          {sec.marks} درجة · الامتحان {SUBJECT_META[sec.subject].examLabel}
                        </div>
                      </div>
                      {bestItem && (
                        <button
                          type="button"
                          onClick={() => launchMission(sec.subject, bestItem.id, 12)}
                          className="min-h-[44px] px-4 rounded-xl bg-[#F5B700] text-[#0B0F14] text-xs font-bold whitespace-nowrap"
                        >
                          Start Lesson →
                        </button>
                      )}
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
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-400" dir="rtl">
                      <span>
                        الدروس التي تمت مراجعتها: {doneCount} من {sec.totalItems}
                      </span>
                      <span>باقي {sec.daysLeft} يوم</span>
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* ==================== TAB 3: PREFERENCES & TURKEY CHOICE ==================== */}
          {tab === 'prefs' && (
            <section className="space-y-4" dir="rtl">
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3">
                <div className="flex items-center gap-2 text-[#38BDF8]">
                  <Sparkles className="w-4 h-4" />
                  <h2 className="text-sm font-bold">سؤال سريع لتظبيط أسلوبك (اختياري)</h2>
                </div>
                {daysSinceStart < 3 ? (
                  <p className="text-xs text-slate-400 leading-relaxed">
                    أول 3 أيام بنركز بس على المهام السهلة بدون أسئلة زيادة. بعد اليوم التالت هتظهرلك
                    اختيارات سريعة تساعدنا نضبط التطبيق على مقاسك.
                  </p>
                ) : (() => {
                    const answeredToday = state.tier2.scenariosAnswered.some((a) => a.day === today);
                    const answeredIds = new Set(state.tier2.scenariosAnswered.map((a) => a.scenarioId));
                    const nextSc = DAY4_SCENARIOS.find((s) => !answeredIds.has(s.id));
                    if (answeredToday || !nextSc) {
                      return (
                        <p className="text-xs text-emerald-400">
                          تمام! اختياراتك محفوظة على جهازك فقط.
                        </p>
                      );
                    }
                    return (
                      <div className="space-y-2">
                        <p className="text-xs text-slate-200">{nextSc.promptAr}</p>
                        {nextSc.options.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              updateState((s) => ({
                                ...s,
                                tier2: {
                                  ...s.tier2,
                                  scenariosAnswered: [
                                    ...s.tier2.scenariosAnswered,
                                    { day: today, scenarioId: nextSc.id, choiceId: opt.id },
                                  ],
                                },
                              }));
                              flash('Saved on your phone');
                            }}
                            className="w-full min-h-[44px] rounded-xl bg-[#0B0F14] border border-[#24303F] hover:border-[#F5B700] px-3 py-2 text-right text-xs text-slate-200"
                          >
                            {opt.labelAr}
                          </button>
                        ))}
                      </div>
                    );
                  })()}
              </div>

              {/* Turkey Choice (Local Only) */}
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">رأيك الخاص في منحة تركيا</h3>
                  <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                    Private
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {isPostExam
                    ? 'امتحانات الترم خلصت — اختيارك هنا يحدد هل نفتح تدريبات المقابلة ولا نركز على مسارك في مصر.'
                    : 'التركيز دلوقتي على امتحانات يناير. اختيارك هنا سري تماماً على جهازك ولا يظهر في ملخص بابا.'}
                </p>
                <div className="space-y-2">
                  {(
                    [
                      ['A_curious', 'مهتم أستكشف المنحة بعد الامتحانات', 'Interested'],
                      ['B_ambivalent', 'لسه متردد — عايز معلومات بسيطة بس', 'Undecided'],
                      ['C_muted', 'مش عايز أسافر — اخفي كروت تركيا نهائياً', 'Hide Turkey Cards'],
                    ] as Array<[TurkeyBranch, string, string]>
                  ).map(([val, descAr, btnEn]) => (
                    <div
                      key={val}
                      className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                        state.tier2.turkeyBranch === val
                          ? 'bg-[#F5B700]/10 border-[#F5B700]'
                          : 'bg-[#0B0F14] border-[#24303F]'
                      }`}
                    >
                      <span className="text-xs text-slate-200">{descAr}</span>
                      <button
                        type="button"
                        onClick={() => {
                          updateState((s) => ({
                            ...s,
                            tier2: { ...s.tier2, turkeyBranch: val },
                          }));
                          flash('Saved privately');
                        }}
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-bold whitespace-nowrap ${
                          state.tier2.turkeyBranch === val
                            ? 'bg-[#F5B700] text-[#0B0F14]'
                            : 'bg-[#131A22] border border-[#24303F] text-slate-200'
                        }`}
                      >
                        {btnEn}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* ==================== TAB 4: DAD BRIEF & PRIVACY ==================== */}
          {tab === 'dad' && (
            <section className="space-y-4" dir="rtl">
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">ملخص اليوم لبابا (أنت بتشوفه الأول)</h2>
                  <span className="font-mono-tabular text-[11px] text-slate-400">{today}</span>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs text-slate-400">اختر طلبك من بابا الليلة:</div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {ASER_REQUEST_CHIPS.map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() =>
                          updateState((s) => ({ ...s, briefRequest: chip.id as AserRequestId }))
                        }
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-right text-xs font-semibold flex items-center justify-between ${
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

                <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 text-xs text-slate-200 space-y-1.5 leading-relaxed">
                  {brief.lines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const text = brief.plainText;
                      if (navigator.share) {
                        try {
                          await navigator.share({ title: 'Super Aser Summary', text });
                          updateState((s) => ({
                            ...s,
                            briefSentDays: Array.from(new Set([...s.briefSentDays, today])),
                          }));
                          flash('Summary shared!');
                          return;
                        } catch {
                          /* cancelled */
                        }
                      }
                      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
                    }}
                    className="min-h-[46px] rounded-xl bg-[#22C55E] text-[#0B0F14] font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send via WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(brief.plainText);
                        flash('Copied!');
                      } catch {
                        flash('Copy manually');
                      }
                    }}
                    className="min-h-[46px] rounded-xl bg-[#0B0F14] border border-[#24303F] text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Copy Summary</span>
                  </button>
                </div>
              </div>

              {/* Hidden-by-default Advanced & Privacy Section */}
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((v) => !v)}
                  className="w-full min-h-[48px] px-4 flex items-center justify-between text-xs font-bold text-slate-300"
                >
                  <span className="flex items-center gap-2">
                    <Settings className="w-4 h-4 text-slate-400" />
                    <span>Privacy & Advanced Options</span>
                  </span>
                  {advancedOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {advancedOpen && (
                  <div className="px-4 pb-4 space-y-3 border-t border-[#24303F] pt-3">
                    <div className="grid grid-cols-2 gap-2">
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
                        <a href="tel:123" className="px-2.5 py-1 rounded bg-[#131A22] border border-[#24303F] text-white">
                          123
                        </a>
                        <a href="tel:16328" className="px-2.5 py-1 rounded bg-[#131A22] border border-[#24303F] text-white">
                          16328
                        </a>
                        <a href="tel:16000" className="px-2.5 py-1 rounded bg-[#131A22] border border-[#24303F] text-white">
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

      {/* Clean Bottom Navigation — 100% English Buttons */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#0B0F14]/95 backdrop-blur border-t border-[#24303F] px-2 pt-1.5 pb-[calc(8px+env(safe-area-inset-bottom))]">
        <div className="max-w-[430px] mx-auto grid grid-cols-4 gap-1">
          {(
            [
              ['today', 'Today', Crosshair],
              ['subjects', 'Subjects', BookOpen],
              ['prefs', 'Options', Sparkles],
              ['dad', 'Dad Brief', Shield],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition ${
                  active ? 'text-[#F5B700] bg-[#131A22]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[11px] font-semibold">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
