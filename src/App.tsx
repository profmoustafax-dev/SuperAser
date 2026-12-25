import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Copy,
  Crosshair,
  ExternalLink,
  Flame,
  Info,
  Lock,
  Map,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { buildDropUrl, type DropEvent, type SubjectId } from './aser/contract';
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

type Tab = 'drop' | 'sectors' | 'intel' | 'brief';

const POST_EXAM_UNLOCK_DAY = '2027-01-22';

export default function App() {
  const [state, setState] = useState<HubState>(() => {
    const initial = loadHubState();
    return ingestOutbox(initial).next;
  });
  const [recentDrop, setRecentDrop] = useState<DropEvent | null>(null);
  const [tab, setTab] = useState<Tab>('drop');
  const [swapped, setSwapped] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const today = todayCairo();

  // Ingest receipts on mount & whenever returning to Super Aser from any study app
  useEffect(() => {
    const sync = () => {
      setState((prev) => {
        const { next, newlyIngested } = ingestOutbox(prev);
        if (newlyIngested.length > 0) {
          setRecentDrop(newlyIngested[newlyIngested.length - 1]);
          setTab('drop');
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

  // Persist changes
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
    Math.min(...(Object.values(EXAM_DATE).map((d) => Math.max(0, daysBetween(today, d))))),
  );

  // Next unskipped Istanbul Intel card (strictly 10% optional slot, hidden forever if Branch C)
  const nextIstanbulCard = useMemo(() => {
    if (state.tier2.turkeyBranch === 'C_muted') return null;
    const skipped = new Set(state.tier2.intelSkippedIds);
    return ISTANBUL_INTEL_CARDS.find((c) => !skipped.has(c.id)) ?? null;
  }, [state.tier2.turkeyBranch, state.tier2.intelSkippedIds]);

  const launchDrop = (subject: SubjectId, archetypeId: string, blockMin: number) => {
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

  // ==================== DAY-1 TRANSPARENT ONBOARDING (MINUTES 0–2) ====================
  if (!state.onboarded) {
    return (
      <div className="min-h-screen bg-[#0B0F14] text-slate-100 tactical-grid px-4 py-6 pb-[calc(24px+env(safe-area-inset-bottom))]">
        <div className="max-w-[430px] mx-auto space-y-4">
          <div className="flex items-center justify-between border-b border-[#24303F] pb-3">
            <div className="flex items-center gap-2">
              <Crosshair className="w-5 h-5 text-[#F5B700]" />
              <span className="font-mono-tabular text-xs tracking-widest uppercase text-[#F5B700]">
                SUPER ASER // v1.0
              </span>
            </div>
            <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded bg-[#131A22] border border-[#24303F] text-emerald-400">
              OFFLINE · ZERO CLOUD
            </span>
          </div>

          {/* Card 1: Role Lock */}
          <section className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-2" dir="rtl">
            <h1 className="text-lg font-bold text-white">أهلاً يا آسر — أنا مساعد مذاكرة تكتيكي بس</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              أنا برنامج (AI Co-Pilot) مش دكتور نفسي، مش مدرس، ومش تطبيق تجسس. مهمتي الوحيدة أوفرلك
              وقتك: أفتحلك <strong className="text-[#F5B700]">مهمة واحدة بس (2 أو 12 دقيقة)</strong>{' '}
              في التطبيق الصح بدل لخبطة الـ 5 تطبيقات.
            </p>
          </section>

          {/* Card 2: Exact 5-Line Father Brief Preview */}
          <section className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3" dir="rtl">
            <div className="flex items-center gap-2 text-[#38BDF8]">
              <Lock className="w-4 h-4 shrink-0" />
              <h2 className="text-sm font-bold">اتفاقية الخصوصية (قبل ما تبدأ)</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              ده الكارت الوحيد (5 سطور) اللي ممكن يتبعت لبابا — <strong>أنت بتشوفه الأول</strong> وما
              بيتبعش إلا لما أنت تضغط إرسال بنفسك. مفيش درجات أسئلة، مفيش أخطاء، ومفيش كلام خاص:
            </p>
            <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 text-xs text-slate-200 space-y-1 leading-relaxed">
              {brief.lines.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              بكل صراحة: بابا هو اللي عمل الكود، لكن النسخة دي مقفولة برمجياً بـ{' '}
              <code className="text-emerald-400 font-mono-tabular">connect-src: none</code> (صفر
              اتصال بالسيرفر) وتقدر تمسح كل بياناتك المحلية بزرار واحد في أي وقت.
            </p>
          </section>

          {/* Card 3: 2 Quick Loadout Toggles (Zero personality test!) */}
          <section className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3" dir="rtl">
            <h2 className="text-sm font-bold text-white">اختياراتك لأول مهمة (تقدر تغيرها في أي وقت)</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  updateState((s) => ({ ...s, ui: { ...s.ui, defaultBlockMin: 2 } }))
                }
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  state.ui.defaultBlockMin === 2
                    ? 'bg-[#F5B700] text-[#0B0F14] border-[#F5B700]'
                    : 'bg-[#0B0F14] text-slate-300 border-[#24303F]'
                }`}
              >
                بداية سريعة: 2 دقيقة (Hot Drop)
              </button>
              <button
                type="button"
                onClick={() =>
                  updateState((s) => ({ ...s, ui: { ...s.ui, defaultBlockMin: 12 } }))
                }
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  state.ui.defaultBlockMin === 12
                    ? 'bg-[#F5B700] text-[#0B0F14] border-[#F5B700]'
                    : 'bg-[#0B0F14] text-slate-300 border-[#24303F]'
                }`}
              >
                مهمة قياسية: 12 دقيقة
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                updateState((s) => ({
                  ...s,
                  ui: { ...s.ui, arabicBridgeDefault: !s.ui.arabicBridgeDefault },
                }))
              }
              className="w-full min-h-[44px] rounded-xl bg-[#0B0F14] border border-[#24303F] px-3 py-2 flex items-center justify-between text-xs"
            >
              <span className="text-slate-200">جسر الشرح المصري في Math & Science</span>
              <span
                className={`font-mono-tabular font-bold ${
                  state.ui.arabicBridgeDefault ? 'text-emerald-400' : 'text-slate-500'
                }`}
              >
                {state.ui.arabicBridgeDefault ? 'ON' : 'OFF'}
              </span>
            </button>
          </section>

          <button
            type="button"
            onClick={() => updateState((s) => ({ ...s, onboarded: true }))}
            className="w-full min-h-[52px] rounded-xl bg-[#F5B700] hover:bg-amber-400 text-[#0B0F14] font-bold text-base shadow-lg shadow-amber-500/15 active:scale-[0.99] transition"
          >
            تمام — ادخل على أول مهمة →
          </button>

          {/* Permanent Egypt Human Lifelines */}
          <p className="text-[11px] text-center text-slate-500 leading-relaxed" dir="rtl">
            لأي طوارئ أو ضغط نفسي شديد في مصر: الإسعاف 123 · الدعم النفسي 16328 · نجدة الطفل 16000
          </p>
        </div>
      </div>
    );
  }

  // ==================== MAIN 4-VIEW TACTICAL HUB ====================
  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 tactical-grid flex flex-col">
      {/* Top Compact Tactical Header */}
      <header className="sticky top-0 z-30 bg-[#0B0F14]/95 backdrop-blur border-b border-[#24303F] px-4 py-3">
        <div className="max-w-[430px] mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-[#F5B700]" />
            <span className="font-mono-tabular text-xs font-bold tracking-wider text-white">
              SUPER ASER
            </span>
          </div>

          {/* 5-of-7 Safe Zone Weekly Quota (ZERO punitive streaks!) */}
          <div className="flex items-center gap-1.5" title="Safe Zone Weekly Quota (5 active + 2 rest shields)">
            <div className="flex items-center gap-1">
              {safeZone.last7.map((d) => (
                <span
                  key={d.day}
                  className={`w-2.5 h-2.5 rounded-sm border ${
                    d.active
                      ? 'bg-[#22C55E] border-[#22C55E]'
                      : d.isToday
                        ? 'bg-transparent border-[#F5B700]'
                        : 'bg-[#131A22] border-[#24303F]'
                  }`}
                />
              ))}
            </div>
            <span className="font-mono-tabular text-[11px] text-slate-300">
              {safeZone.activeCount}/5
            </span>
          </div>

          <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded bg-[#131A22] border border-[#24303F] text-[#F5B700]">
            D-{closestExamDays}
          </span>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#131A22] border border-[#22C55E] text-emerald-300 text-xs font-semibold px-4 py-2 rounded-full shadow-xl">
          {toast}
        </div>
      )}

      <main className="flex-1 px-4 pt-4 pb-[calc(88px+env(safe-area-inset-bottom))]">
        <div className="max-w-[430px] mx-auto space-y-4">
          {/* ==================== VIEW 1: DROP (HOME) ==================== */}
          {tab === 'drop' && (
            <>
              {/* Verified Debrief Banner upon returning from a Study App */}
              {recentDrop && (
                <section
                  className="rounded-2xl bg-[#131A22] border border-[#22C55E]/60 p-4 space-y-2"
                  dir="rtl"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[#22C55E]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span className="text-sm font-bold">
                        {recentDrop.blocksCompleted > 0
                          ? 'مهمة موثّقة اتحسبت على الخريطة!'
                          : 'تم تسجيل المحاولة (Cheap Intel)'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRecentDrop(null)}
                      className="text-xs text-slate-400 px-2 py-1"
                    >
                      إخفاء
                    </button>
                  </div>
                  <p className="text-xs text-slate-300">
                    {SUBJECT_META[recentDrop.subjectId].nameAr} ({recentDrop.archetypeId}) ·{' '}
                    <span className="font-mono-tabular text-white">
                      {recentDrop.attempts} reps · {Math.max(1, Math.round(recentDrop.durationSec / 60))}m
                    </span>
                  </p>
                  <p className="text-[11px] text-[#38BDF8]">
                    {recentDrop.blocksCompleted > 0
                      ? 'خروج على فوز! تقدر توقف دلوقتي وتكمل بكرة، أو تضغط على ملخص بابا.'
                      : 'مفيش أي عقوبة — كشفت نقطة البداية، والمرة الجاية هتقفلها أسرع.'}
                  </p>
                </section>
              )}

              {/* Single Hero "Next Best Drop" Card */}
              {activeDrop ? (
                <section className="rounded-2xl bg-[#131A22] border border-[#24303F] p-5 space-y-4 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#F5B700] bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-md">
                      NEXT BEST DROP
                    </span>
                    <span className="font-mono-tabular text-xs text-slate-400">
                      EXAM {SUBJECT_META[activeDrop.subject].examLabel}
                    </span>
                  </div>

                  <div dir="rtl" className="space-y-1">
                    <div className="text-xs text-slate-400 font-mono-tabular" dir="ltr">
                      SECTOR: {SUBJECT_META[activeDrop.subject].nameEn.toUpperCase()} · {activeDrop.id}
                    </div>
                    <h1 className="text-2xl font-bold text-white">
                      {SUBJECT_META[activeDrop.subject].nameAr}
                    </h1>
                    <p className="text-xs text-slate-300">
                      وزن السؤال في الشهادة: ~{activeDrop.marks} درجة · مثال محلول أولاً ثم سؤالين
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="rounded-lg bg-[#0B0F14] border border-[#24303F] py-2">
                      <div className="font-mono-tabular text-sm font-bold text-white">
                        {state.ui.defaultBlockMin}:00
                      </div>
                      <div className="text-[10px] text-slate-400">ON BLOCK</div>
                    </div>
                    <div className="rounded-lg bg-[#0B0F14] border border-[#24303F] py-2">
                      <div className="font-mono-tabular text-sm font-bold text-[#38BDF8]">
                        {state.ui.defaultBlockMin <= 3 ? '0:00' : '3:00'}
                      </div>
                      <div className="text-[10px] text-slate-400">RESET BREAK</div>
                    </div>
                    <div className="rounded-lg bg-[#0B0F14] border border-[#24303F] py-2">
                      <div className="font-mono-tabular text-sm font-bold text-[#22C55E]">
                        {activeDrop.level === 0
                          ? 'NEW'
                          : activeDrop.level === 1
                            ? 'WARM'
                            : 'REVIEW'}
                      </div>
                      <div className="text-[10px] text-slate-400">STATUS</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      launchDrop(activeDrop.subject, activeDrop.id, state.ui.defaultBlockMin)
                    }
                    className="w-full min-h-[54px] rounded-xl bg-[#F5B700] hover:bg-amber-400 text-[#0B0F14] font-extrabold text-base flex items-center justify-center gap-2 shadow-lg shadow-amber-500/15 active:scale-[0.99] transition"
                  >
                    <span>
                      LAUNCH {state.ui.defaultBlockMin}-MIN DROP
                    </span>
                    <ExternalLink className="w-4 h-4" />
                  </button>

                  {/* Low-friction Hot Drop (2m) + 1-Alternative Swap */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => launchDrop(activeDrop.subject, activeDrop.id, 2)}
                      className="min-h-[44px] rounded-xl bg-[#0B0F14] border border-[#38BDF8]/50 text-[#38BDF8] text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>2-Min Hot Drop</span>
                    </button>
                    {altDrop && (
                      <button
                        type="button"
                        onClick={() => setSwapped((v) => !v)}
                        className="min-h-[44px] rounded-xl bg-[#0B0F14] border border-[#24303F] text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>
                          Swap → {SUBJECT_META[swapped ? primaryDrop!.subject : altDrop.subject].nameEn}
                        </span>
                      </button>
                    )}
                  </div>
                </section>
              ) : (
                <section className="rounded-2xl bg-[#131A22] border border-[#22C55E]/40 p-5 text-center space-y-2" dir="rtl">
                  <CheckCircle2 className="w-8 h-8 text-[#22C55E] mx-auto" />
                  <h2 className="text-lg font-bold text-white">كل المهام المستحقة اليوم خلصت!</h2>
                  <p className="text-xs text-slate-400">تقدر ترتاح دلوقتي أو تختار أي قطاع من الخريطة.</p>
                </section>
              )}

              {/* Anti-Wrapper Guarantee Note */}
              <div
                className="rounded-xl bg-[#131A22]/60 border border-[#24303F] px-3.5 py-2.5 flex items-center justify-between text-[11px] text-slate-400"
                dir="rtl"
              >
                <span>الخريطة بتتحرك بس لما تحل فعلياً جوه التطبيقات الـ 5.</span>
                <span className="font-mono-tabular text-slate-300">
                  {safeZone.activeCount}/5 WK
                </span>
              </div>

              {/* Below-the-Fold 10% Optional Istanbul Intel Card (1-Tap Skip, Zero Pressure) */}
              {nextIstanbulCard && (
                <section
                  className="rounded-2xl bg-[#131A22]/80 border border-[#24303F] p-4 space-y-2.5"
                  dir="rtl"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-slate-300">
                      <Compass className="w-4 h-4 text-[#38BDF8]" />
                      <span className="text-xs font-bold">معلومة إسطنبول (اختيارية · 30 ثانية)</span>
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
                      className="min-h-[36px] px-3 rounded-lg bg-[#0B0F14] border border-[#24303F] text-[11px] text-slate-400 hover:text-white"
                    >
                      تخطي (Skip)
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

          {/* ==================== VIEW 2: SECTORS (140-MARK MAP) ==================== */}
          {tab === 'sectors' && (
            <section className="space-y-3">
              <div className="flex items-center justify-between" dir="rtl">
                <h2 className="text-base font-bold text-white">خريطة الـ 140 درجة (87 نمط امتحان)</h2>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  ZERO RAW SCORES
                </span>
              </div>

              {sectors.map((sec) => {
                const touchedPct = Math.round(
                  ((sec.touched + sec.soloPass + sec.delayedPass) / Math.max(1, sec.totalItems)) * 100,
                );
                const solidPct = Math.round(
                  ((sec.soloPass + sec.delayedPass) / Math.max(1, sec.totalItems)) * 100,
                );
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
                        <div className="font-mono-tabular text-[11px] text-slate-400" dir="ltr">
                          {sec.marks} MARKS · {SUBJECT_META[sec.subject].examLabel} · GAP {sec.cepedaGap}d
                        </div>
                      </div>
                      {bestItem && (
                        <button
                          type="button"
                          onClick={() => launchDrop(sec.subject, bestItem.id, state.ui.defaultBlockMin)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-[#0B0F14] border border-[#F5B700]/60 text-[#F5B700] text-xs font-bold whitespace-nowrap"
                        >
                          Drop {bestItem.id} →
                        </button>
                      )}
                    </div>

                    {/* Progress bar: touched (amber) + verified solo/delayed pass (emerald) */}
                    <div className="h-2.5 w-full rounded-full bg-[#0B0F14] overflow-hidden relative border border-[#24303F]">
                      <div
                        className="absolute inset-y-0 left-0 bg-[#F5B700]/50 transition-all"
                        style={{ width: `${touchedPct}%` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 bg-[#22C55E] transition-all"
                        style={{ width: `${solidPct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between font-mono-tabular text-[11px] text-slate-400">
                      <span>Touched: {sec.touched + sec.soloPass + sec.delayedPass}/{sec.totalItems}</span>
                      <span className="text-[#22C55E]">Verified Pass: {sec.soloPass + sec.delayedPass}</span>
                      <span>D-{sec.daysLeft}</span>
                    </div>
                  </div>
                );
              })}

              <p className="text-[11px] text-slate-400 text-center" dir="rtl">
                ملاحظة: امتحان المستوى الرفيع 3–4 يناير وإجازة 7 يناير خارج الـ 140 درجة، خفّف فيهم البلوكات.
              </p>
            </section>
          )}

          {/* ==================== VIEW 3: INTEL (TRANSPARENT DISCOVERY + TURKEY BRANCH) ==================== */}
          {tab === 'intel' && (
            <section className="space-y-4" dir="rtl">
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-2">
                <div className="flex items-center gap-2 text-[#38BDF8]">
                  <Sparkles className="w-4 h-4" />
                  <h2 className="text-sm font-bold">التخصيص الشفاف (محلي على جهازك فقط)</h2>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  مفيش أي اختبارات شخصية ولا تصنيفات (زي MBTI). التطبيق بيلاحظ بس أسلوب شغلك الفعلي،
                  وبيسألك قبل ما يغيّر أي إعداد.
                </p>
              </div>

              {/* Member-Checking Cards (only shown once >=5 signals across >=10 days) */}
              {state.tier2.hypotheses
                .filter((h) => h.memberCheck === 'awaiting_aser')
                .map((h) => (
                  <div
                    key={h.id}
                    className="rounded-2xl bg-[#131A22] border border-[#F5B700] p-4 space-y-3"
                  >
                    <p className="text-xs text-white leading-relaxed">{h.summaryAr}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          updateState((s) => ({
                            ...s,
                            ui:
                              h.dimension === 'blockMin'
                                ? { ...s.ui, defaultBlockMin: 2 }
                                : s.ui,
                            tier2: {
                              ...s.tier2,
                              hypotheses: s.tier2.hypotheses.map((x) =>
                                x.id === h.id ? { ...x, memberCheck: 'spot_on' } : x,
                              ),
                            },
                          }));
                          flash('تم اعتماد التعديل!');
                        }}
                        className="min-h-[44px] rounded-xl bg-[#22C55E] text-[#0B0F14] text-xs font-bold"
                      >
                        مظبوط (Spot on)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateState((s) => ({
                            ...s,
                            tier2: {
                              ...s.tier2,
                              hypotheses: s.tier2.hypotheses.map((x) =>
                                x.id === h.id ? { ...x, memberCheck: 'off_base' } : x,
                              ),
                            },
                          }));
                          flash('تمام — لغينا الاقتراح');
                        }}
                        className="min-h-[44px] rounded-xl bg-[#0B0F14] border border-[#24303F] text-slate-300 text-xs font-semibold"
                      >
                        مش صح (Off base)
                      </button>
                    </div>
                  </div>
                ))}

              {/* Day 4+ Optional 30-sec Scenario */}
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3">
                <h3 className="text-sm font-bold text-white">سؤال سريع اختياري (30 ثانية)</h3>
                {daysSinceStart < 3 ? (
                  <p className="text-xs text-slate-400 leading-relaxed">
                    مقفول أول 3 أيام عن قصد — دلوقتي بنركز بس على أول فوز سهل في المذاكرة، وبعد اليوم
                    التالت يفتح سؤال اختياري واحد في اليوم.
                  </p>
                ) : (() => {
                    const answeredToday = state.tier2.scenariosAnswered.some((a) => a.day === today);
                    const answeredIds = new Set(state.tier2.scenariosAnswered.map((a) => a.scenarioId));
                    const nextSc = DAY4_SCENARIOS.find((s) => !answeredIds.has(s.id));
                    if (answeredToday || !nextSc) {
                      return (
                        <p className="text-xs text-emerald-400">
                          كفاية أسئلة النهارده — كل اختياراتك محفوظة محلياً عندك فقط.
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
                              flash('اتحفظت محلياً على جهازك فقط');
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

              {/* Local-Only Turkey Branch Control (NEVER sent to Dad) */}
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">قرارك الخاص بملف منحة تركيا</h3>
                  <span className="text-[10px] font-mono-tabular text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                    LOCAL ONLY
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {isPostExam
                    ? 'امتحانات الترم خلصت — اختيارك هنا يحدد هل نفتح معسكر الاستعداد للمقابلة ولا نركز على مسارك في مصر فقط.'
                    : 'التحضير المكثف مقفول تلقائياً لحد ما تخلص امتحانات 21 يناير. اختيارك هنا سري تماماً على جهازك ولا يظهر في تقرير بابا.'}
                </p>
                <div className="space-y-2">
                  {(
                    [
                      ['A_curious', 'مهتم أستكشف المنحة بجدية بعد 21 يناير'],
                      ['B_ambivalent', 'فضولي لكن متردد — عايز معلومات حيادية بس'],
                      ['C_muted', 'مش عايز أسافر — اخفي كل كروت تركيا نهائياً'],
                    ] as Array<[TurkeyBranch, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        updateState((s) => ({
                          ...s,
                          tier2: { ...s.tier2, turkeyBranch: val },
                        }));
                        flash(
                          val === 'C_muted'
                            ? 'تم إخفاء كل كروت تركيا نهائياً.'
                            : 'تم حفظ اختيارك محلياً فقط.',
                        );
                      }}
                      className={`w-full min-h-[44px] rounded-xl border px-3 py-2 text-right text-xs font-semibold ${
                        state.tier2.turkeyBranch === val
                          ? 'bg-[#F5B700]/15 border-[#F5B700] text-[#F5B700]'
                          : 'bg-[#0B0F14] border-[#24303F] text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* ==================== VIEW 4: BRIEF & PRIVACY VAULT ==================== */}
          {tab === 'brief' && (
            <section className="space-y-4" dir="rtl">
              {/* Live Symmetrical 5-Line Father Brief */}
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">تقرير بابا اليومي (أنت بتشوفه الأول)</h2>
                  <span className="font-mono-tabular text-[11px] text-slate-400">{today}</span>
                </div>

                {/* Aser's Optional Request Chip */}
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-400">اختر طلبك من بابا الليلة (اختياري):</div>
                  <div className="flex flex-wrap gap-1.5">
                    {ASER_REQUEST_CHIPS.map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() =>
                          updateState((s) => ({ ...s, briefRequest: chip.id as AserRequestId }))
                        }
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
                          state.briefRequest === chip.id
                            ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#38BDF8]'
                            : 'bg-[#0B0F14] border-[#24303F] text-slate-300'
                        }`}
                      >
                        {chip.labelAr}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Exact Verbatim 5-Line Preview */}
                <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 text-xs text-slate-200 space-y-1.5 leading-relaxed">
                  {brief.lines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>

                {/* 100% Aser-Initiated Send Controls */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const text = brief.plainText;
                      if (navigator.share) {
                        try {
                          await navigator.share({ title: 'Super Aser Brief', text });
                          updateState((s) => ({
                            ...s,
                            briefSentDays: Array.from(new Set([...s.briefSentDays, today])),
                          }));
                          flash('تمت مشاركة الملخص!');
                          return;
                        } catch {
                          /* user cancelled */
                        }
                      }
                      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
                    }}
                    className="min-h-[46px] rounded-xl bg-[#22C55E] text-[#0B0F14] font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    <span>ابعته لبابا (واتساب)</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(brief.plainText);
                        flash('تم نسخ الـ 5 سطور');
                      } catch {
                        flash('انسخ النص يدوياً');
                      }
                    }}
                    className="min-h-[46px] rounded-xl bg-[#0B0F14] border border-[#24303F] text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-4 h-4" />
                    <span>نسخ الكارت</span>
                  </button>
                </div>
              </div>

              {/* Privacy Audit, Sanitized Snapshot & Wipe */}
              <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3">
                <div className="flex items-center gap-2 text-emerald-400">
                  <Shield className="w-4 h-4" />
                  <h3 className="text-sm font-bold">جدار الخصوصية وتدقيق الشبكة</h3>
                </div>
                <div className="text-[11px] text-slate-300 space-y-1 leading-relaxed">
                  <div>
                    • سياسة الشبكة:{' '}
                    <code className="font-mono-tabular text-emerald-400">connect-src: none</code> (صفر
                    اتصالات خلفية من Super Aser).
                  </div>
                  <div>• اللي محفوظ محلياً بس: قرار تركيا، إجابات السيناريوهات، والاقتراحات المؤقتة.</div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const snap = buildSanitizedSnapshot(state);
                      try {
                        await navigator.clipboard.writeText(snap);
                        flash('تم نسخ لقطة التطوير المنقّاة (بدون أي بيانات خاصة)');
                      } catch {
                        flash('تعذّر النسخ التلقائي');
                      }
                    }}
                    className="min-h-[44px] rounded-xl bg-[#0B0F14] border border-[#24303F] text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Info className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>تصدير Snapshot منقّى</span>
                  </button>

                  {!confirmWipe ? (
                    <button
                      type="button"
                      onClick={() => setConfirmWipe(true)}
                      className="min-h-[44px] rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>مسح الخزنة الخاصة</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setState((s) => wipeTier2Vault(s));
                        setConfirmWipe(false);
                        flash('تم مسح الخزنة الخاصة بالكامل');
                      }}
                      className="min-h-[44px] rounded-xl bg-rose-600 text-white text-xs font-bold"
                    >
                      تأكيد المسح النهائي؟
                    </button>
                  )}
                </div>
              </div>

              {/* Permanent Egypt Crisis Circuit-Breaker */}
              <div className="rounded-2xl bg-[#131A22] border border-amber-500/30 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-[#F5B700]">
                  <ShieldAlert className="w-4 h-4" />
                  <h3 className="text-xs font-bold">أرقام الدعم البشري الفوري في مصر</h3>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  لو حسيت بضغط شديد أو خطر في أي وقت، التطبيق ده مش بديل للبشر — كلم حد تثق فيه فوراً أو:
                </p>
                <div className="flex flex-wrap gap-2 pt-1 font-mono-tabular text-xs" dir="ltr">
                  <a href="tel:123" className="px-3 py-1.5 rounded-lg bg-[#0B0F14] border border-[#24303F] text-white">
                    123 Emergency
                  </a>
                  <a href="tel:16328" className="px-3 py-1.5 rounded-lg bg-[#0B0F14] border border-[#24303F] text-white">
                    16328 Mental Health
                  </a>
                  <a href="tel:16000" className="px-3 py-1.5 rounded-lg bg-[#0B0F14] border border-[#24303F] text-white">
                    16000 Child Line
                  </a>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Bottom 4-Tab Navigation (44px+ touch targets, safe-area padded) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#0B0F14]/95 backdrop-blur border-t border-[#24303F] px-2 pt-1.5 pb-[calc(8px+env(safe-area-inset-bottom))]">
        <div className="max-w-[430px] mx-auto grid grid-cols-4 gap-1">
          {(
            [
              ['drop', 'Drop', Crosshair],
              ['sectors', 'Sectors', Map],
              ['intel', 'Intel', Sparkles],
              ['brief', 'Brief', Shield],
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
