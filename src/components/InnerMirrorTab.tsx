import React, { useState } from 'react';
import { CheckCircle2, Compass, HeartHandshake, Sparkles, Target, Zap } from 'lucide-react';
import type { SubjectId } from '../aser/contract';
import {
  DISCOVERY_QUESTIONS,
  DISCOVERY_ROUNDS,
  INCLINATION_LABELS,
  type AserAnalysisReport,
  type InclinationKey,
} from '../aser/discoveryEngine';
import type { BehavioralEventType, HubState, InnerMirrorState } from '../aser/hubStore';
import { SUBJECT_META } from '../aser/triage';

type MirrorView = 'radar' | 'rounds' | 'selves' | 'woop' | 'confidence';

const HELP_CHIPS_AR = [
  'يثق فيّ ويسيبني أختار ميعاد مذاكرتي بنفسي',
  'يكتفي بتقارير تليجرام بدون ما يسألني «ذاكرت ولا لأ؟»',
  'يشجعني بكلمة هادية لما أخلص مهمة من غير ما يزود الطلبات',
  'يساعدني في تجهيز أوراق المنحة في صمت بدون توتر',
  'يحترم وقت راحتي ولعبي بعد ما أخلص مهمتي اليومية',
];

const BLOCK_CHIPS_AR = [
  'الزنّ أو السؤال المتكرر عن المذاكرة',
  'المقارنة بحد تاني أو كلام «مستقبلك هيضيع»',
  'السؤال عن الدرجات أو الغلطات بعد الدرس',
  'التذكير بالمنحة التركية كضغط أو شرط',
];

const WOOP_PRESETS = [
  {
    label: 'After School → 2-Min Start',
    ifAr: 'أول ما أرجع وأرتاح نص ساعة (قبل ما أفتح PUBG)',
    obsAr: 'هحس بكسل أو إن المنهج كبير ومش عارف أبدأ',
    thenAr: 'هضغط 2-Min Quick Start وأسمع شرح دقيقتين بس، ولو كملت يبقى مكسب',
  },
  {
    label: 'After Maghrib → 12-Min Mission',
    ifAr: 'بعد صلاة المغرب مباشرة على المكتب',
    obsAr: 'صحابي هيبعتولي على الموبايل نلعب ماتش',
    thenAr: 'هقفل مهمة واحدة (١٢ دقيقة) الأول وبعدها أدخل ألعب بمزاج رايق',
  },
];

interface Props {
  state: HubState;
  analysis: AserAnalysisReport;
  activeRound: 1 | 2 | 3 | 4;
  setActiveRound: (r: 1 | 2 | 3 | 4) => void;
  onToggleOption: (questionId: string, optionId: string, multiSelect?: number) => void;
  onUpdateCustomGoal: (val: string) => void;
  onSaveRound: (round: 1 | 2 | 3 | 4) => void;
  onConfirmProfile: () => void;
  onSaveInnerMirror: (
    nextMirror: InnerMirrorState,
    logType: BehavioralEventType,
    logDetail: string,
    triggerSync: boolean,
  ) => void;
  onFlash: (msg: string) => void;
}

const RADAR_AXES: InclinationKey[] = [
  'leadership',
  'social',
  'analytical',
  'tech',
  'creative',
  'kinetic',
];

const RadarChartSvg: React.FC<{ analysis: AserAnalysisReport }> = ({ analysis }) => {
  const cx = 140;
  const cy = 120;
  const maxR = 76;
  const pctMap = new Map(analysis.allInclinations.map((x) => [x.key, x.pct]));
  const maxVal = Math.max(35, ...analysis.allInclinations.map((x) => x.pct));

  const pt = (idx: number, radius: number) => {
    const angle = (Math.PI * 2 * idx) / RADAR_AXES.length - Math.PI / 2;
    return {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    };
  };

  const polyPoints = RADAR_AXES.map((key, idx) => {
    const v = pctMap.get(key) ?? 0;
    const r = Math.max(10, (v / maxVal) * maxR);
    const p = pt(idx, r);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(' ');

  return (
    <svg viewBox="0 0 280 240" className="w-full max-w-[290px] mx-auto select-none">
      {[0.33, 0.66, 1].map((scale) => {
        const ring = RADAR_AXES.map((_, idx) => {
          const p = pt(idx, maxR * scale);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        }).join(' ');
        return (
          <polygon
            key={scale}
            points={ring}
            fill="none"
            stroke="#24303F"
            strokeWidth="1"
          />
        );
      })}
      {RADAR_AXES.map((_, idx) => {
        const p = pt(idx, maxR);
        return (
          <line
            key={idx}
            x1={cx}
            y1={cy}
            x2={p.x}
            y2={p.y}
            stroke="#24303F"
            strokeWidth="1"
          />
        );
      })}
      <polygon
        points={polyPoints}
        fill="rgba(245, 183, 0, 0.22)"
        stroke="#F5B700"
        strokeWidth="2"
      />
      {RADAR_AXES.map((key, idx) => {
        const v = pctMap.get(key) ?? 0;
        const p = pt(idx, Math.max(10, (v / maxVal) * maxR));
        const lbl = pt(idx, maxR + 24);
        return (
          <g key={key}>
            <circle cx={p.x} cy={p.y} r="3.5" fill="#F5B700" />
            <text
              x={lbl.x}
              y={lbl.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#CBD5E1"
              fontSize="9"
              fontWeight="700"
            >
              {INCLINATION_LABELS[key].nameEn.split(' ')[0]} ({v}%)
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const InnerMirrorTab: React.FC<Props> = ({
  state,
  analysis,
  activeRound,
  setActiveRound,
  onToggleOption,
  onUpdateCustomGoal,
  onSaveRound,
  onConfirmProfile,
  onSaveInnerMirror,
  onFlash,
}) => {
  const [view, setView] = useState<MirrorView>(
    analysis.completedRoundsCount >= 4 ? 'radar' : 'rounds',
  );
  const [draftMirror, setDraftMirror] = useState<InnerMirrorState>(state.innerMirror);

  const roundQuestions = DISCOVERY_QUESTIONS.filter((q) => q.round === activeRound);
  const roundMeta = DISCOVERY_ROUNDS.find((r) => r.round === activeRound)!;

  const toggleChip = (field: 'helpsAr' | 'blocksAr', text: string) => {
    setDraftMirror((prev) => {
      const cur = prev.howToHelpMe[field];
      const next = cur.includes(text) ? cur.filter((x) => x !== text) : [...cur, text];
      return { ...prev, howToHelpMe: { ...prev.howToHelpMe, [field]: next } };
    });
  };

  return (
    <section className="space-y-4">
      {/* Sub-Navigation Pills (100% English) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {(
          [
            ['radar', 'Profile Radar'],
            ['rounds', `Discovery (${analysis.completedRoundsCount}/4)`],
            ['selves', 'Possible Selves'],
            ['woop', 'WOOP Plan'],
            ['confidence', 'Confidence & Dad'],
          ] as Array<[MirrorView, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setView(id)}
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

      {/* ==================== 1. VISUAL RIASEC PROFILE RADAR ==================== */}
      {view === 'radar' && (
        <div className="space-y-4" dir="rtl">
          <div className="rounded-2xl bg-[#131A22] border border-[#F5B700]/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#F5B700]">
                <Sparkles className="w-4 h-4 shrink-0" />
                <h2 className="text-sm font-bold">مرآة ميولك السداسية (RIASEC Radar)</h2>
              </div>
              {state.tier2.profileConfirmed && (
                <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded">
                  Confirmed ✓
                </span>
              )}
            </div>

            <RadarChartSvg analysis={analysis} />

            <div className="space-y-1.5">
              {analysis.allInclinations.map((inc) => (
                <div key={inc.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-200">
                    <span className="font-semibold">{inc.labelAr}</span>
                    <span className="font-mono-tabular text-[#F5B700] font-bold">{inc.pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0B0F14] overflow-hidden">
                    <div
                      className="h-full bg-[#F5B700]"
                      style={{ width: `${Math.min(100, inc.pct * 2)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#0B0F14] border border-[#24303F] p-3 space-y-1.5 text-xs">
              <div>
                <span className="text-slate-400">هدفك: </span>
                <strong className="text-white">{analysis.statedGoalAr}</strong>
              </div>
              <div>
                <span className="text-slate-400">إنجاز ٢٠٢٧ اللي هتفخر بيه: </span>
                <span className="text-emerald-300 font-semibold">{analysis.win2027Ar}</span>
              </div>
              <div>
                <span className="text-slate-400">أكبر عائق للمذاكرة: </span>
                <span className="text-amber-300">{analysis.mainBlockerAr}</span>
              </div>
              {analysis.topValuesAr.length > 0 && (
                <div>
                  <span className="text-slate-400">أهم قيمك: </span>
                  <span className="text-sky-300">{analysis.topValuesAr.join(' · ')}</span>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-sky-500/10 border border-sky-500/35 p-3 space-y-1 text-xs">
              <div className="font-bold text-sky-300">ليه التركيبة دي قوية جداً لمستقبلك؟</div>
              <p className="text-slate-200 leading-relaxed">{analysis.personalizedTurkeyBridgeAr}</p>
            </div>

            <div className="grid grid-cols-2 gap-2" dir="ltr">
              {!state.tier2.profileConfirmed ? (
                <button
                  type="button"
                  onClick={onConfirmProfile}
                  className="min-h-[42px] rounded-xl bg-emerald-500 text-[#0B0F14] font-extrabold text-xs"
                >
                  Profile Fits Me ✓
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setView('selves')}
                  className="min-h-[42px] rounded-xl bg-[#F5B700] text-[#0B0F14] font-extrabold text-xs"
                >
                  Open Possible Selves →
                </button>
              )}
              <button
                type="button"
                onClick={() => setView('woop')}
                className="min-h-[42px] rounded-xl bg-[#0B0F14] border border-[#24303F] text-sky-300 font-bold text-xs"
              >
                Build WOOP Plan →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. 4-ROUND DISCOVERY WIZARD ==================== */}
      {view === 'rounds' && (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-1.5">
            {DISCOVERY_ROUNDS.map((r) => {
              const done = state.tier2.discovery.completedRounds.includes(r.round);
              const active = activeRound === r.round;
              return (
                <button
                  key={r.round}
                  type="button"
                  onClick={() => setActiveRound(r.round)}
                  className={`min-h-[44px] rounded-xl border text-xs font-bold flex flex-col items-center justify-center px-1 transition ${
                    active
                      ? 'bg-[#F5B700] text-[#0B0F14] border-[#F5B700]'
                      : done
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                        : 'bg-[#131A22] border-[#24303F] text-slate-300'
                  }`}
                >
                  <span>Round {r.round}</span>
                  <span className="text-[10px] opacity-85">{done ? 'Done ✓' : 'Open'}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-4" dir="rtl">
            <div className="space-y-1 border-b border-[#24303F] pb-3">
              <div className="text-[11px] font-bold text-[#F5B700]" dir="ltr">
                {roundMeta.titleEn}
              </div>
              <h3 className="text-base font-bold text-white">{roundMeta.titleAr}</h3>
              <p className="text-xs text-slate-400">{roundMeta.subtitleAr}</p>
            </div>

            {roundQuestions.map((q) => {
              const picked = state.tier2.discovery.answers[q.id] ?? [];
              return (
                <div key={q.id} className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-slate-100 leading-relaxed">{q.promptAr}</p>
                    {q.multiSelect && (
                      <span className="text-[10px] font-bold text-sky-300 bg-sky-500/15 px-2 py-0.5 rounded shrink-0">
                        {picked.length}/{q.multiSelect}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {q.options.map((opt) => {
                      const isSelected = picked.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onToggleOption(q.id, opt.id, q.multiSelect)}
                          className={`w-full min-h-[44px] rounded-xl border px-3 py-2 text-right text-xs font-semibold transition ${
                            isSelected
                              ? 'bg-[#F5B700]/15 border-[#F5B700] text-white'
                              : 'bg-[#0B0F14] border-[#24303F] text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {opt.labelAr}
                        </button>
                      );
                    })}
                  </div>
                  {q.allowCustomText && (
                    <input
                      type="text"
                      value={state.tier2.discovery.customGoalText ?? ''}
                      placeholder={q.customPlaceholderAr}
                      onChange={(e) => onUpdateCustomGoal(e.target.value)}
                      className="w-full min-h-[48px] rounded-xl bg-[#0B0F14] border border-[#24303F] focus:border-[#F5B700] focus:outline-none px-3.5 py-2 text-base text-white placeholder:text-slate-500"
                    />
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => {
                onSaveRound(activeRound);
                if (activeRound === 4) setView('radar');
              }}
              className="w-full min-h-[50px] rounded-xl bg-[#F5B700] hover:bg-amber-400 text-[#0B0F14] font-extrabold text-sm"
            >
              Save Round {activeRound}
            </button>
          </div>
        </div>
      )}

      {/* ==================== 3. POSSIBLE SELVES + SELF-GENERATED UTILITY ==================== */}
      {view === 'selves' && (
        <div className="rounded-2xl bg-[#131A22] border border-sky-500/35 p-4 space-y-4" dir="rtl">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-sky-300">
              <Compass className="w-4 h-4" />
              <h2 className="text-sm font-bold">تمرين «النسخة القادمة مني» (Possible Selves)</h2>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              تمرين علمي مثبت (Oyserman) بيساعدك تشوف نفسك من جوا بوضوح وتربط المذاكرة بحلمك بكلامك أنت مش بكلام حد تاني.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-emerald-300">
              ١) النسخة اللي عايز أشوف نفسي عليها في ٢٠٢٨ (بكلامك):
            </label>
            <textarea
              rows={2}
              value={draftMirror.hopedSelfAr}
              placeholder="مثال: شاب مستقل بيتكلم ٣ لغات وبيجهّز لإدارة أعمال وشركات عالمية..."
              onChange={(e) => setDraftMirror((p) => ({ ...p, hopedSelfAr: e.target.value }))}
              className="w-full rounded-xl bg-[#0B0F14] border border-[#24303F] focus:border-emerald-400 focus:outline-none px-3.5 py-2.5 text-base text-white placeholder:text-slate-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-amber-300">
              ٢) النسخة اللي مش عايز أوصلها أبداً (اللي بخاف منها):
            </label>
            <textarea
              rows={2}
              value={draftMirror.fearedSelfAr}
              placeholder="مثال: أندم إني أجّلت وضيّعت فرصتي في مجموع عالي ومنحة دولية..."
              onChange={(e) => setDraftMirror((p) => ({ ...p, fearedSelfAr: e.target.value }))}
              className="w-full rounded-xl bg-[#0B0F14] border border-[#24303F] focus:border-amber-400 focus:outline-none px-3.5 py-2.5 text-base text-white placeholder:text-slate-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-sky-300">
              ٣) جسر هدفي بكلامي (إزاي مذاكرة النهارده بتخدم حلمي في البيزنس والمستقبل؟):
            </label>
            <textarea
              rows={2}
              value={draftMirror.selfUtilityBridgeAr}
              placeholder="اكتب جملة واحدة مقتنع بيها إنت..."
              onChange={(e) => setDraftMirror((p) => ({ ...p, selfUtilityBridgeAr: e.target.value }))}
              className="w-full rounded-xl bg-[#0B0F14] border border-[#24303F] focus:border-sky-400 focus:outline-none px-3.5 py-2.5 text-base text-white placeholder:text-slate-500"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              onSaveInnerMirror(
                draftMirror,
                'INNER_MIRROR_SAVED',
                `Possible Selves saved (${draftMirror.hopedSelfAr.slice(0, 40)})`,
                true,
              );
              onFlash('Possible Selves saved ✓');
            }}
            className="w-full min-h-[48px] rounded-xl bg-[#F5B700] text-[#0B0F14] font-extrabold text-sm"
            dir="ltr"
          >
            Save My Inner Mirror
          </button>
        </div>
      )}

      {/* ==================== 4. WOOP / IF-THEN IMPLEMENTATION INTENTION ==================== */}
      {view === 'woop' && (
        <div className="rounded-2xl bg-[#131A22] border border-emerald-500/35 p-4 space-y-4" dir="rtl">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-emerald-400">
              <Zap className="w-4 h-4" />
              <h2 className="text-sm font-bold">خطة التنفيذ الذكية (WOOP · If-Then)</h2>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              أثبتت الدراسات إن الطلاب في سن ١٥–١٦ اللي بيكتبوا خطة «لو حصل كذا ← هعمل كذا» بيحلوا أسئلة أكتر بـ <strong className="text-emerald-300">+٦٠٪</strong> بدون ما حد يزنّ عليهم!
            </p>
          </div>

          {/* 1-Tap Quick Templates */}
          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-400">تقدر تبدأ بقالب جاهز وتعدّل عليه:</div>
            <div className="grid grid-cols-1 gap-1.5" dir="ltr">
              {WOOP_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() =>
                    setDraftMirror((prev) => ({
                      ...prev,
                      woopIfAr: p.ifAr,
                      woopObstacleAr: p.obsAr,
                      woopThenAr: p.thenAr,
                    }))
                  }
                  className="min-h-[40px] px-3 rounded-xl bg-[#0B0F14] border border-[#24303F] hover:border-emerald-400 text-xs font-bold text-sky-300 text-left"
                >
                  Use Template: {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#F5B700]">
                IF (الوقت / الإشارة اليومية اللي هبدأ عندها):
              </label>
              <input
                type="text"
                value={draftMirror.woopIfAr}
                placeholder="مثال: بعد صلاة العصر وقبل PUBG..."
                onChange={(e) => setDraftMirror((p) => ({ ...p, woopIfAr: e.target.value }))}
                className="w-full min-h-[46px] rounded-xl bg-[#0B0F14] border border-[#24303F] focus:border-[#F5B700] focus:outline-none px-3.5 text-base text-white placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-amber-300">
                OBSTACLE (العقبة اللي ممكن تخليني أكسل):
              </label>
              <input
                type="text"
                value={draftMirror.woopObstacleAr}
                placeholder="مثال: هحس إن الدرس طويل أو صحابي هيبعتولي..."
                onChange={(e) => setDraftMirror((p) => ({ ...p, woopObstacleAr: e.target.value }))}
                className="w-full min-h-[46px] rounded-xl bg-[#0B0F14] border border-[#24303F] focus:border-amber-400 focus:outline-none px-3.5 text-base text-white placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-emerald-300">
                THEN (رد الفعل الفوري اللي هعمله تلقائياً):
              </label>
              <input
                type="text"
                value={draftMirror.woopThenAr}
                placeholder="مثال: هضغط 2-Min Quick Start وأسمع شرح دقيقتين بس..."
                onChange={(e) => setDraftMirror((p) => ({ ...p, woopThenAr: e.target.value }))}
                className="w-full min-h-[46px] rounded-xl bg-[#0B0F14] border border-[#24303F] focus:border-emerald-400 focus:outline-none px-3.5 text-base text-white placeholder:text-slate-500"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onSaveInnerMirror(
                draftMirror,
                'INNER_MIRROR_SAVED',
                `WOOP Plan: IF(${draftMirror.woopIfAr.slice(0, 25)}) -> THEN(${draftMirror.woopThenAr.slice(0, 25)})`,
                true,
              );
              onFlash('WOOP Plan active on Today ✓');
            }}
            className="w-full min-h-[48px] rounded-xl bg-emerald-500 text-[#0B0F14] font-extrabold text-sm"
            dir="ltr"
          >
            Activate My WOOP Plan
          </button>
        </div>
      )}

      {/* ==================== 5. CONFIDENCE 0-10 & HOW-TO-HELP-ME CARD ==================== */}
      {view === 'confidence' && (
        <div className="space-y-4" dir="rtl">
          {/* Confidence 0-10 per subject */}
          <div className="rounded-2xl bg-[#131A22] border border-[#24303F] p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-[#F5B700]">
              <Target className="w-4 h-4" />
              <h2 className="text-sm font-bold">مقياس ثقتك في كل مادة الآن (٠ إلى ١٠)</h2>
            </div>
            <p className="text-xs text-slate-400">
              بدون أي امتحان — قيّم إحساسك بالثقة دلوقتي عشان نشوفها بتطلع من ٣ إلى ٨ مع كل درس بتقفّله!
            </p>

            <div className="space-y-3">
              {(['arabic', 'social', 'english', 'math', 'science'] as SubjectId[]).map((sid) => {
                const val = draftMirror.confidenceBySubject[sid] ?? 5;
                return (
                  <div key={sid} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-200">{SUBJECT_META[sid].nameAr}</span>
                      <span className="font-mono-tabular font-extrabold text-[#F5B700]" dir="ltr">
                        {val} / 10
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      value={val}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        setDraftMirror((p) => ({
                          ...p,
                          confidenceBySubject: { ...p.confidenceBySubject, [sid]: n },
                        }));
                      }}
                      className="w-full accent-[#F5B700]"
                      dir="ltr"
                    />
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(
                  new Date(),
                );
                const histEntries = (
                  ['arabic', 'social', 'english', 'math', 'science'] as SubjectId[]
                ).map((sid) => ({
                  day: today,
                  subjectId: sid,
                  score: draftMirror.confidenceBySubject[sid] ?? 5,
                }));
                const updated: InnerMirrorState = {
                  ...draftMirror,
                  confidenceHistory: [...draftMirror.confidenceHistory, ...histEntries].slice(-50),
                };
                setDraftMirror(updated);
                onSaveInnerMirror(
                  updated,
                  'CONFIDENCE_UPDATED',
                  histEntries.map((h) => `${h.subjectId}=${h.score}`).join(','),
                  true,
                );
                onFlash('Confidence scores saved ✓');
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#F5B700] text-[#0B0F14] font-extrabold text-xs"
              dir="ltr"
            >
              Save Confidence Baseline
            </button>
          </div>

          {/* How to Help Me Card for Dad */}
          <div className="rounded-2xl bg-[#131A22] border border-sky-500/35 p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-sky-300">
              <HeartHandshake className="w-4 h-4" />
              <h2 className="text-sm font-bold">كارت الشراكة: إزاي بابا يساعدني؟</h2>
            </div>
            <p className="text-xs text-slate-400">
              اختار بوضوح إيه أكتر حاجة بتساعدك من بابا وإيه اللي بيقفّلك — وده هيوصله مباشرة في التقرير.
            </p>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-emerald-300">✅ أكتر حاجة بتساعدني من بابا:</div>
              {HELP_CHIPS_AR.map((txt) => {
                const active = draftMirror.howToHelpMe.helpsAr.includes(txt);
                return (
                  <button
                    key={txt}
                    type="button"
                    onClick={() => toggleChip('helpsAr', txt)}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-right text-xs font-semibold flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-500 text-white'
                        : 'bg-[#0B0F14] border-[#24303F] text-slate-300'
                    }`}
                  >
                    <span>{txt}</span>
                    {active && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-amber-300">⛔ أكتر حاجة بتقفّلني من المذاكرة:</div>
              {BLOCK_CHIPS_AR.map((txt) => {
                const active = draftMirror.howToHelpMe.blocksAr.includes(txt);
                return (
                  <button
                    key={txt}
                    type="button"
                    onClick={() => toggleChip('blocksAr', txt)}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-right text-xs font-semibold flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-amber-500/15 border-amber-500 text-white'
                        : 'bg-[#0B0F14] border-[#24303F] text-slate-300'
                    }`}
                  >
                    <span>{txt}</span>
                    {active && <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-300">
                رسالة إضافية حابب تقولها لبابا (اختياري):
              </label>
              <input
                type="text"
                value={draftMirror.howToHelpMe.customNoteAr}
                placeholder="اكتب أي حاجة حابب بابا يعرفها..."
                onChange={(e) =>
                  setDraftMirror((p) => ({
                    ...p,
                    howToHelpMe: { ...p.howToHelpMe, customNoteAr: e.target.value },
                  }))
                }
                className="w-full min-h-[46px] rounded-xl bg-[#0B0F14] border border-[#24303F] focus:border-sky-400 focus:outline-none px-3.5 text-base text-white placeholder:text-slate-500"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                onSaveInnerMirror(
                  draftMirror,
                  'INNER_MIRROR_SAVED',
                  `How-to-Help-Me updated (${draftMirror.howToHelpMe.helpsAr.length} helps, ${draftMirror.howToHelpMe.blocksAr.length} blocks)`,
                  true,
                );
                onFlash('Partnership Card saved & synced ✓');
              }}
              className="w-full min-h-[46px] rounded-xl bg-sky-500 text-[#0B0F14] font-extrabold text-xs"
              dir="ltr"
            >
              Save Partnership Card
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
