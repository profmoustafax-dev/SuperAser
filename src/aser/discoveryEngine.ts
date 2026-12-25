// 4-Round Tactical Discovery Engine, Inclination Analyzer & Adaptive Goal-to-Scholarship Planner
import type { SubjectId } from './contract';

export type InclinationKey =
  | 'tech'
  | 'analytical'
  | 'leadership'
  | 'creative'
  | 'social'
  | 'kinetic';

export interface DiscoveryQuestion {
  id: string;
  round: 1 | 2 | 3 | 4;
  multiSelect?: number; // max choices if multi-select
  allowCustomText?: boolean;
  customPlaceholderAr?: string;
  promptAr: string;
  options: Array<{
    id: string;
    labelAr: string;
    inclination?: InclinationKey;
    tag?: string;
  }>;
}

export const INCLINATION_LABELS: Record<
  InclinationKey,
  { nameAr: string; nameEn: string; turkeyHookAr: string; matchingIntelIds: string[] }
> = {
  tech: {
    nameAr: 'التقنية والهندسة والبرمجة',
    nameEn: 'Tech & Engineering',
    turkeyHookAr:
      'مدارس إمام وخطيب الدولية فيها ورش روبوتات وبرمجة وبطولات Drone Football، وخريجيها بيتصدروا كليات هندسة الكمبيوتر والميكانيكا في تركيا مع منحة Mezun Akademi الجامعية.',
    matchingIntelIds: ['ist_04', 'ist_05', 'ist_02'],
  },
  analytical: {
    nameAr: 'التحليل وحل المشكلات والاستراتيجية',
    nameEn: 'Strategy & Analysis',
    turkeyHookAr:
      'منهج الثانوية في تركيا بيديك رياضيات وفيزياء وكيمياء قوية مع مناظرات بـ11 لغة، وبيفتحلك باب أرقى كليات الهندسة والطب والكمبيوتر بـ 3 لغات (عربي + إنجليزي + تركي).',
    matchingIntelIds: ['ist_05', 'ist_02', 'ist_03'],
  },
  leadership: {
    nameAr: 'القيادة والتنظيم وإدارة الفرق',
    nameEn: 'Leadership & Organization',
    turkeyHookAr:
      'الحياة وسط طلاب من 97 دولة ونموذج محاكاة منظمة التعاون الإسلامي (Model OIC) ونظام السكن المنضبط بيبني شخصية قيادية عالمية من سن 15 سنة.',
    matchingIntelIds: ['ist_01', 'ist_04', 'ist_07'],
  },
  creative: {
    nameAr: 'التصميم والإبداع وبناء الأشياء',
    nameEn: 'Design & Creation',
    turkeyHookAr:
      'معامل الطباعة ثلاثية الأبعاد والروبوتات والفنون والأنشطة الثقافية ومعرض الدول بتديك مساحة حقيقية تطلع فيها إبداعك قدام طلاب من العالم كله.',
    matchingIntelIds: ['ist_04', 'ist_01', 'ist_06'],
  },
  social: {
    nameAr: 'التواصل والصحبة العالمية والأثر',
    nameEn: 'Global Connection & Impact',
    turkeyHookAr:
      'فصل واحد فيه 97 جنسية و141 لغة ومخيمات صيفية وشتوية ورحلات لمدن تركيا — تجربة بتعمل فيها شبكة صحاب حول العالم كله وتتعلم لغة تالتة.',
    matchingIntelIds: ['ist_01', 'ist_06', 'ist_04'],
  },
  kinetic: {
    nameAr: 'الرياضة والحركة والمغامرة الميدانية',
    nameEn: 'Sports & Adventure',
    turkeyHookAr:
      'ملاعب كورة وتنس وتايكوندو ومصارعة وكشافة وسباحة في معسكرات صيفية وشتوية مجانية مع رحلات لمدن تاريخية وتذكرة سفر لمصر كل صيف.',
    matchingIntelIds: ['ist_04', 'ist_06', 'ist_08'],
  },
};

export const DISCOVERY_ROUNDS: Array<{
  round: 1 | 2 | 3 | 4;
  titleEn: string;
  titleAr: string;
  subtitleAr: string;
}> = [
  {
    round: 1,
    titleEn: 'Round 1 · Strengths',
    titleAr: 'الجولة ١: خريطة ميولك العملية',
    subtitleAr: '6 مواقف سريعة تكشف إيه النوع اللي بتبدع فيه فعلاً',
  },
  {
    round: 2,
    titleEn: 'Round 2 · Drivers',
    titleAr: 'الجولة ٢: بوصلة القيم والدوافع',
    subtitleAr: 'إيه أكتر حاجات بتحرّكك وتخليك عايز تنجح فعلاً؟',
  },
  {
    round: 3,
    titleEn: 'Round 3 · Your Goals',
    titleAr: 'الجولة ٣: أهدافك وعوائق المذاكرة',
    subtitleAr: 'حدد حلمك بنفسك + إيه أكتر حاجة بتعطلك دلوقتي',
  },
  {
    round: 4,
    titleEn: 'Round 4 · Turkey Pulse',
    titleAr: 'الجولة ٤: نظرتك الصريحة لمنحة تركيا',
    subtitleAr: 'بصراحة 100% — إيه اللي يشدّك وإيه اللي يخوّفك؟',
  },
];

export const DISCOVERY_QUESTIONS: DiscoveryQuestion[] = [
  // ---------- ROUND 1: 6 Practical Inclination Scenarios ----------
  {
    id: 'r1_q1',
    round: 1,
    promptAr: '١) لو فريقك داخل مسابقة أو مهمة كبيرة (برا المدرسة خالص)، بتختار أنهي دور تلقائياً؟',
    options: [
      { id: 'tech', labelAr: 'أظبّط الأجهزة والتقنية أو البرمجة', inclination: 'tech' },
      { id: 'analytical', labelAr: 'أخطط التكتيك وأحل الألغاز الصعبة', inclination: 'analytical' },
      { id: 'leadership', labelAr: 'أقود الفريق وأوزع الأدوار على الكل', inclination: 'leadership' },
      { id: 'kinetic', labelAr: 'أنزل بنفسي في المواجهة والحركة السريعة', inclination: 'kinetic' },
    ],
  },
  {
    id: 'r1_q2',
    round: 1,
    promptAr: '٢) لو قدامك أسبوع إجازة فاضي تماماً ومحدش بيراقبك، إيه أكتر نشاط هيشدّك تعمله؟',
    options: [
      { id: 'tech', labelAr: 'أفكّك وأركّب حاجة أو أتعلم برمجة/لعبة تقنية', inclination: 'tech' },
      { id: 'creative', labelAr: 'أصمم فيديو، مونتاج، رسم، أو فكرة مبتكرة', inclination: 'creative' },
      { id: 'social', labelAr: 'أخرج مع صحابي وأتعرّف على ناس وثقافات جديدة', inclination: 'social' },
      { id: 'kinetic', labelAr: 'ألعب رياضة أو أسافر وأجرب مغامرة جديدة', inclination: 'kinetic' },
    ],
  },
  {
    id: 'r1_q3',
    round: 1,
    promptAr: '٣) لما بتتفرج على يوتيوب أو تيك توك بمزاجك، إيه الفيديوهات اللي بتكملها للآخر؟',
    options: [
      { id: 'tech', labelAr: 'موبايلات، عربيات، تكنولوجيا، درونز، أو كمبيوتر', inclination: 'tech' },
      { id: 'analytical', labelAr: 'تجارب علمية، ألغاز ذكاء، أو تحليلات استراتيجية', inclination: 'analytical' },
      { id: 'leadership', labelAr: 'قصص نجاح وبزنس وإزاي ناس بنوا مشاريعهم', inclination: 'leadership' },
      { id: 'creative', labelAr: 'جرافيك، تصوير، أنيميشن، أو بناء عوالم ألعاب', inclination: 'creative' },
    ],
  },
  {
    id: 'r1_q4',
    round: 1,
    promptAr: '٤) لو المدرسة عملتلك مشروع تخرج حر بميزانية مفتوحة، تحب تبني إيه؟',
    options: [
      { id: 'tech', labelAr: 'روبوت أو تطبيق موبايل يحل مشكلة حقيقية', inclination: 'tech' },
      { id: 'leadership', labelAr: 'بطولة رياضية أو حدث كبير أديره من الألف للياء', inclination: 'leadership' },
      { id: 'social', labelAr: 'مبادرة أو قناة أساعد بيها شباب من دول مختلفة', inclination: 'social' },
      { id: 'analytical', labelAr: 'بحث علمي أو نموذج ذكي يفسر ظاهرة محيرة', inclination: 'analytical' },
    ],
  },
  {
    id: 'r1_q5',
    round: 1,
    promptAr: '٥) إيه أكتر نوع تحدّي بيخليك تتحمس وتقول «أنا قدّها»؟',
    options: [
      { id: 'analytical', labelAr: 'مسألة أو لغز محدش عارف يحله غيري', inclination: 'analytical' },
      { id: 'kinetic', labelAr: 'منافسة مباشرة بوقت محدد فيها سرعة وأكشن', inclination: 'kinetic' },
      { id: 'creative', labelAr: 'إني أعمل حاجة شكلها احترافي ومميز عن الكل', inclination: 'creative' },
      { id: 'leadership', labelAr: 'إني أمسك مسؤولية وأثبت إني أقدر أعتمد على نفسي', inclination: 'leadership' },
    ],
  },
  {
    id: 'r1_q6',
    round: 1,
    promptAr: '٦) لو هتتعلم مهارة جديدة في شهر واحد وتبقى شاطر فيها جداً، تختار إيه؟',
    options: [
      { id: 'tech', labelAr: 'البرمجة والذكاء الاصطناعي أو هندسة الأجهزة', inclination: 'tech' },
      { id: 'social', labelAr: 'إتقان لغة جديدة والتحدث بثقة قدام الناس', inclination: 'social' },
      { id: 'leadership', labelAr: 'التجارة وإدارة الفلوس والمشاريع', inclination: 'leadership' },
      { id: 'kinetic', labelAr: 'رياضة قتالية أو كورة أو لياقة بدنية عالية', inclination: 'kinetic' },
    ],
  },

  // ---------- ROUND 2: Core Values & Motivational Drivers ----------
  {
    id: 'r2_values',
    round: 2,
    multiSelect: 3,
    promptAr: 'اختر أهم ٣ حاجات فعلاً بيفرقوا معاك في حياتك (حتى لو محدش شايفك):',
    options: [
      { id: 'independence', labelAr: 'الاستقلالية وإن قراري يبقى في إيدي', tag: 'independence' },
      { id: 'respect', labelAr: 'الاحترام والمكانة وسط الناس وأصحابي', tag: 'respect' },
      { id: 'career_money', labelAr: 'مستقبل قوي ودخل مادي ممتاز', tag: 'career_money' },
      { id: 'travel', labelAr: 'السفر واكتشاف بلاد وتجارب جديدة', tag: 'travel' },
      { id: 'mastery', labelAr: 'إني أكون متقن ومميز في حاجة صعبة', tag: 'mastery' },
      { id: 'brotherhood', labelAr: 'صحبة جدعة وعلاقات قوية من العالم', tag: 'brotherhood' },
      { id: 'family_pride', labelAr: 'إني أفرّح أهلي وأكون مصدر فخر ليهم', tag: 'family_pride' },
      { id: 'faith_purpose', labelAr: 'هدف ديني ورسالة ليها معنى في حياتي', tag: 'faith_purpose' },
    ],
  },
  {
    id: 'r2_style',
    round: 2,
    promptAr: 'إيه أكتر أسلوب تشجيع بيجيب معاك نتيجة حقيقية (ومش بيضايقك)؟',
    options: [
      { id: 'direct_short', labelAr: 'كلام مباشر وقصير بدون محاضرات طويلة', tag: 'direct' },
      { id: 'challenge', labelAr: 'التحدي السريع وتقفيل مهام قصيرة ورا بعض', tag: 'challenge' },
      { id: 'step_by_step', labelAr: 'شرح هادي خطوة بخطوة يطمني إني فاهم', tag: 'calm' },
      { id: 'freedom', labelAr: 'يتسابلي حرية اختيار الوقت والمادة بدون زنّ', tag: 'autonomy' },
    ],
  },

  // ---------- ROUND 3: Personal Goals & Avoidance Blockers ----------
  {
    id: 'r3_goal',
    round: 3,
    allowCustomText: true,
    customPlaceholderAr: 'أو اكتب هدفك بكلامك إنت هنا...',
    promptAr: '١) شايف نفسك في أنهي اتجاه بعد ٣ إلى ٥ سنين؟ (اختر الأقرب أو اكتب بنفسك)',
    options: [
      { id: 'eng_cs', labelAr: 'هندسة كمبيوتر / برمجة / ذكاء اصطناعي' },
      { id: 'eng_mech', labelAr: 'هندسة (ميكانيكا / كهرباء / عمارة / طيران)' },
      { id: 'medicine', labelAr: 'طب أو صيدلة أو علوم طبية' },
      { id: 'business', labelAr: 'بيزنس وإدارة أعمال وشركات عالمية' },
      { id: 'islamic_global', labelAr: 'علوم شرعية ولغات وتأثير دولي' },
      { id: 'exploring', labelAr: 'لسه بستكشف — بس عايز مجموع يسيب كل الأبواب مفتوحة' },
    ],
  },
  {
    id: 'r3_blocker',
    round: 3,
    promptAr: '٢) بصراحة تامة: إيه أكتر سبب بيخليك تأجل فتح المذاكرة دلوقتي؟',
    options: [
      { id: 'fear_fail', labelAr: 'بقلق إني أذاكر وبردو أغلط أو أجيب درجة وحشة' },
      { id: 'emi_hard', labelAr: 'المصطلحات الإنجليزي في Math وScience تقيلة عليّ' },
      { id: 'too_much', labelAr: 'المنهج كبير قوي ومش عارف أبدأ منين بالظبط' },
      { id: 'pressure', labelAr: 'لما حد يضغط عليّ أو يزنّ بحس إني مش عايز أذاكر' },
      { id: 'boring', labelAr: 'المذاكرة مملة مقارنة باللعب والخروج' },
    ],
  },
  {
    id: 'r3_win2027',
    round: 3,
    promptAr: '٣) إيه الإنجاز اللي لو حققته في ٢٠٢٧ هتحس فعلاً إنك راضي وفخور بنفسك؟',
    options: [
      { id: 'high_prep3', labelAr: 'أجيب مجموع عالي في تالتة إعدادي يثبت إني قدّها' },
      { id: 'travel_turkey', labelAr: 'أتقبل في منحة تركيا وأبدأ حياة جديدة مستقلة' },
      { id: 'stem_tech', labelAr: 'أدخل مدرسة متفوقين أو تكنولوجيا تطبيقية في مصر' },
      { id: 'self_control', labelAr: 'أتحكم في وقتي وأنجح من غير ما حد يضغط عليّ' },
    ],
  },

  // ---------- ROUND 4: Honest Turkey Scholarship Pulse ----------
  {
    id: 'r4_attractions',
    round: 4,
    multiSelect: 2,
    promptAr: '١) لو فكرت في منحة ثانوية إمام وخطيب في تركيا، إيه أكتر حاجتين يشدّوك فيها؟',
    options: [
      { id: 'attr_tech', labelAr: 'نوادي الروبوتات والبرمجة والدرونز وكليات الهندسة/الطب' },
      { id: 'attr_global', labelAr: 'أصحاب من 97 دولة وسفر وتجربة دولية حقيقية' },
      { id: 'attr_indep', labelAr: 'الاستقلالية والاعتماد على النفس وتذكرة سفر لمصر كل صيف' },
      { id: 'attr_lang', labelAr: 'إتقان اللغة التركية بجانب العربي والإنجليزي' },
      { id: 'attr_islamic', labelAr: 'الجمع بين الدراسة الحديثة والتأسيس الديني والقرآن' },
      { id: 'attr_none', labelAr: 'بصراحة مفيش حاجة شدّاني أوي دلوقتي' },
    ],
  },
  {
    id: 'r4_fears',
    round: 4,
    multiSelect: 2,
    promptAr: '٢) وبنفس الصراحة: إيه أكتر حاجتين مقلقينك في موضوع السفر لتركيا؟',
    options: [
      { id: 'fear_home', labelAr: 'الغربة والبعد عن بابا وماما وأصحابي في مصر' },
      { id: 'fear_turkish', labelAr: 'صعوبة اللغة التركية والدراسة بها من أول سنة' },
      { id: 'fear_dorm', labelAr: 'قواعد السكن الداخلي وتقييد الموبايل والخروج' },
      { id: 'fear_interview', labelAr: 'مقابلة المنحة والقرآن والتجويد أو إني أترفض' },
      { id: 'fear_year', labelAr: 'إن الثانوي هناك 4 سنين (سنة زيادة عن مصر)' },
      { id: 'fear_none', labelAr: 'مش قلقان — مستعد أخوض التجربة' },
    ],
  },
  {
    id: 'r4_stance',
    round: 4,
    promptAr: '٣) قرارك الحالي تجاه المنحة التركية (تقدر تغيره في أي وقت بعد الامتحانات):',
    options: [
      { id: 'A_curious', labelAr: 'متحمس — عايز أجهّز نفسي للمنحة بعد امتحانات يناير' },
      { id: 'B_ambivalent', labelAr: 'فضولي بس لسه متردد — عايز أتعرف أكتر بهدوء بدون ضغط' },
      { id: 'C_muted', labelAr: 'مش عايز أسافر دلوقتي — خلينا نركز على مستقبلي في مصر' },
    ],
  },
];

// ==================== 8 VERIFIED TDV 2027 DOCUMENTS (ROTATING DAILY CHECK) ====================
export interface ScholarshipDocItem {
  id: string;
  titleAr: string;
  detailAr: string;
  phase: 'now' | 'feb';
}

export const TDV_DOCUMENTS: ScholarshipDocItem[] = [
  {
    id: 'doc_nid',
    titleAr: 'بطاقة الرقم القومي لآسر (سن 15 سنة)',
    detailAr: 'ضرورية عشان يطلع جواز سفر صالح 7 سنوات بدل 3 سنوات.',
    phase: 'now',
  },
  {
    id: 'doc_passport',
    titleAr: 'جواز سفر مصري صالح 5+ سنوات (باسم إنجليزي مطابق تماماً)',
    detailAr: 'وقف الديانة يشترط جواز سفر صالح 5 سنوات على الأقل عند الوصول.',
    phase: 'now',
  },
  {
    id: 'doc_prep2',
    titleAr: 'بيان درجات الصف الثاني الإعدادي (Prep 2 ≥ 70%) مختوم',
    detailAr: 'ده المستند الأساسي اللي بيترفع على بوابة dbys.tdv.org في يناير–فبراير.',
    phase: 'now',
  },
  {
    id: 'doc_birth',
    titleAr: 'شهادة ميلاد مصرية مميكنة حديثة (نسختين)',
    detailAr: 'موضح بها الرقم القومي وتاريخ الميلاد بدقة.',
    phase: 'now',
  },
  {
    id: 'doc_photos',
    titleAr: 'صور بيومترية بخلفية بيضاء (6 صور 4.5×6 + 8 صور 5×6 + نسخة رقمية)',
    detailAr: 'مطلوبة للبوابة الإلكترونية وللملف الورقي عند المقابلة.',
    phase: 'now',
  },
  {
    id: 'doc_enrollment',
    titleAr: 'إثبات قيد بالصف الثالث الإعدادي + حسن سير وسلوك',
    detailAr: 'خطاب من المدرسة يثبت إنه في تالتة إعدادي بدون عقوبات تأديبية.',
    phase: 'feb',
  },
  {
    id: 'doc_referees',
    titleAr: 'بيانات ١ إلى ٢ مرجع/توصية (مدير مدرسة أو مدرس أو محفظ قرآن)',
    detailAr: 'الاسم الكامل + رقم الهاتف + البريد الإلكتروني + الجهة بدقة.',
    phase: 'feb',
  },
  {
    id: 'doc_certs',
    titleAr: 'شهادات أنشطة أو قرآن أو برمجة/رياضة (إن وجدت)',
    detailAr: 'اختيارية لكن بتقوي بند «المواهب الخاصة» في المقابلة الشخصية.',
    phase: 'feb',
  },
];

// ==================== REAL-TIME PROFILE ANALYSIS & ADAPTIVE PLAN ====================
export interface DiscoveryResponses {
  answers: Record<string, string[]>; // questionId -> selected option ids
  customGoalText?: string;
  completedRounds: number[];
}

export interface AserAnalysisReport {
  completedRoundsCount: number;
  isComplete: boolean;
  topInclinations: Array<{ key: InclinationKey; pct: number; labelAr: string }>;
  allInclinations: Array<{ key: InclinationKey; score: number; pct: number; labelAr: string }>;
  topValuesAr: string[];
  preferredStyle: 'direct' | 'calm';
  preferredStyleAr: string;
  statedGoalAr: string;
  win2027Ar: string;
  mainBlockerId: string;
  mainBlockerAr: string;
  fatherDirectiveDoAr: string;
  fatherDirectiveStopAr: string;
  turkeyAttractionAr: string[];
  turkeyFearAr: string[];
  personalizedGoalBannerAr: string;
  personalizedTurkeyBridgeAr: string;
  recommendedIntelOrder: string[];
  recommendedStudyPitchAr: string;
  round1DetailsAr: Array<{ promptAr: string; pickedAr: string }>;
}

export function analyzeAserProfile(
  responses: DiscoveryResponses,
  blocksBySubject: Partial<Record<SubjectId, number>>,
): AserAnalysisReport {
  const ans = responses.answers;

  // 1. Score 6 inclinations from Round 1 + mild behavioral tie-breaker from study apps
  const counts: Record<InclinationKey, number> = {
    tech: 0,
    analytical: 0,
    leadership: 0,
    creative: 0,
    social: 0,
    kinetic: 0,
  };
  for (const q of DISCOVERY_QUESTIONS.filter((x) => x.round === 1)) {
    const picked = ans[q.id] ?? [];
    for (const id of picked) {
      const opt = q.options.find((o) => o.id === id);
      if (opt?.inclination) counts[opt.inclination] += 2;
    }
  }
  if ((blocksBySubject.math ?? 0) + (blocksBySubject.science ?? 0) > 0) {
    counts.analytical += 1;
    counts.tech += 1;
  }

  const totalScore = Math.max(1, Object.values(counts).reduce((a, b) => a + b, 0));
  const sortedInclinations = (Object.keys(counts) as InclinationKey[])
    .map((key) => ({
      key,
      score: counts[key],
      pct: Math.round((counts[key] / totalScore) * 100),
      labelAr: INCLINATION_LABELS[key].nameAr,
    }))
    .sort((a, b) => b.score - a.score);

  const top1 = sortedInclinations[0];
  const top2 = sortedInclinations[1];

  // 2. Values & Coaching Style
  const valuesQ = DISCOVERY_QUESTIONS.find((q) => q.id === 'r2_values')!;
  const topValuesAr = (ans.r2_values ?? [])
    .map((id) => valuesQ.options.find((o) => o.id === id)?.labelAr)
    .filter((x): x is string => Boolean(x));

  const styleQ = DISCOVERY_QUESTIONS.find((q) => q.id === 'r2_style')!;
  const stylePicked = (ans.r2_style ?? [])[0];
  const preferredStyle: 'direct' | 'calm' = stylePicked === 'step_by_step' ? 'calm' : 'direct';
  const preferredStyleAr =
    styleQ.options.find((o) => o.id === stylePicked)?.labelAr || 'كلام مباشر وقصير بدون محاضرات';

  // 3. Goal, 2027 Win & Blocker
  const goalQ = DISCOVERY_QUESTIONS.find((q) => q.id === 'r3_goal')!;
  const goalPickedId = (ans.r3_goal ?? [])[0] ?? '';
  const goalOpt = goalQ.options.find((o) => o.id === goalPickedId);
  const statedGoalAr =
    (responses.customGoalText && responses.customGoalText.trim()) ||
    goalOpt?.labelAr ||
    'مجموع عالي في تالتة إعدادي يفتحلي كل الأبواب';

  const winQ = DISCOVERY_QUESTIONS.find((q) => q.id === 'r3_win2027')!;
  const win2027Ar =
    winQ.options.find((o) => o.id === (ans.r3_win2027 ?? [])[0])?.labelAr || 'لم يُحدد بعد';

  const blockerQ = DISCOVERY_QUESTIONS.find((q) => q.id === 'r3_blocker')!;
  const mainBlockerId = (ans.r3_blocker ?? [])[0] ?? '';
  const mainBlockerAr =
    blockerQ.options.find((o) => o.id === mainBlockerId)?.labelAr ||
    'عدم معرفة نقطة البداية بوضوح';

  // Tailored Father Directive directly calibrated to Aser's real self-reported blocker
  const FATHER_DIRECTIVES: Record<string, { doAr: string; stopAr: string }> = {
    pressure: {
      doAr: 'سيبله اختيار ميعاد البداية بنفسه واكتفي بمتابعة إشعار تليجرام بصمت — استقلاليته هي مفتاح فتحه للتطبيق.',
      stopAr: 'ممنوع الزنّ أو السؤال «فتحت التطبيق ولا لأ؟» — آسر صرّح بنفسه إن الضغط بيخليه يقفل المذاكرة فوراً.',
    },
    fear_fail: {
      doAr: 'امدح البداية والجهد فقط («عاش إنك جربت درس النهارده») بدون أي سؤال عن الدرجات أو الغلطات.',
      stopAr: 'ممنوع أي مقارنة بغيره أو تعليق على الأخطاء — الخوف من الفشل هو السبب اللي بيعطّله.',
    },
    emi_hard: {
      doAr: 'شجّعه يسمع الشرح الصوتي بالمصري الأول قبل ما يقرأ الأسئلة الإنجليزي.',
      stopAr: 'ممنوع استعجاله في الترجمة أو اختبار مفردات إنجليزي شفوي فجأة.',
    },
    too_much: {
      doAr: 'ذكّره بهدوء إن المطلوب منه مهمة واحدة بس في اليوم من Super Aser ومش مطلوب يبص على باقي المنهج.',
      stopAr: 'ممنوع الكلام عن حجم المنهج الكلي أو عدد المواد الباقية.',
    },
    boring: {
      doAr: 'اربط نهاية المهمة بوقت راحته/لعبه بحرية كمكافأة طبيعية بدون شروط مستفزة.',
      stopAr: 'ممنوع محاضرات طويلة عن أهمية المستقبل وقت ما يكون زهقان.',
    },
  };
  const directive = FATHER_DIRECTIVES[mainBlockerId] ?? FATHER_DIRECTIVES.pressure;

  // 4. Turkey attractions & fears
  const attrQ = DISCOVERY_QUESTIONS.find((q) => q.id === 'r4_attractions')!;
  const turkeyAttractionAr = (ans.r4_attractions ?? [])
    .map((id) => attrQ.options.find((o) => o.id === id)?.labelAr)
    .filter((x): x is string => Boolean(x));

  const fearQ = DISCOVERY_QUESTIONS.find((q) => q.id === 'r4_fears')!;
  const turkeyFearAr = (ans.r4_fears ?? [])
    .map((id) => fearQ.options.find((o) => o.id === id)?.labelAr)
    .filter((x): x is string => Boolean(x));

  // Round 1 per-question breakdown for Detailed Analysis Report
  const round1DetailsAr = DISCOVERY_QUESTIONS.filter((x) => x.round === 1).map((q) => {
    const pickedId = (ans[q.id] ?? [])[0];
    const pickedAr = q.options.find((o) => o.id === pickedId)?.labelAr ?? 'لم يُجب';
    return { promptAr: q.promptAr, pickedAr };
  });

  // 5. Personalized Adaptive Bridge (Cycle 2: addresses Business + 3 Languages + ALL specific fears!)
  const primaryMeta = INCLINATION_LABELS[top1.key];
  const hasRound1 = (responses.completedRounds ?? []).includes(1);
  const personalizedGoalBannerAr = hasRound1
    ? `هدفك: ${statedGoalAr} · قوتك: ${top1.labelAr}`
    : 'اكمل جولات الاستكشاف (دقيقتين) عشان نضبط خطتك على هدفك وميولك';

  let personalizedTurkeyBridgeAr = primaryMeta.turkeyHookAr;
  if (goalPickedId === 'business' || (ans.r4_attractions ?? []).includes('attr_lang')) {
    personalizedTurkeyBridgeAr =
      'في عالم البيزنس والشركات العالمية، شاب بيتكلم ٣ لغات (عربي + إنجليزي + تركي) وعنده شبكة علاقات من ٩٧ دولة من سن ١٥ سنة بيكون سابق غيره بسنين ضوئية — ' +
      primaryMeta.turkeyHookAr;
  }

  const fearNotes: string[] = [];
  const fears = ans.r4_fears ?? [];
  if (fears.includes('fear_interview')) {
    fearNotes.push(
      'بالنسبة لقلق المقابلة والقرآن: تقييم المنحة 80% منه أكاديمي و20% بس ديني، وبعد امتحانات يناير عندنا 10 أسابيع هادية نتدرب فيهم على القراءة والمقابلة بدون أي توتر، وحتى لو ما حصلش نصيب مجموعك بيفتحلك STEM ومدارس WE في مصر.',
    );
  }
  if (fears.includes('fear_dorm')) {
    fearNotes.push(
      'بالنسبة لقواعد السكن والموبايل: الموبايل مش ممنوع نهائياً؛ بيتقفل بس وقت الحصة والنوم والمذاكرة عشان التركيز ومفتوح في الراحة والويك إند.',
    );
  }
  if (fears.includes('fear_home')) {
    fearNotes.push(
      'بالنسبة للغربة: المنحة فيها تذكرة سفر رايح جاي لمصر كل صيف وصحاب من 97 دولة، والقرار بيفضل قرارك أنت 100%.',
    );
  }
  if (fears.includes('fear_turkish')) {
    fearNotes.push(
      'بالنسبة للغة التركية: أولى ثانوي فيها 20 حصة تركي أسبوعياً + دروس تقوية مسائية بالتدريج.',
    );
  }
  if (fears.includes('fear_year')) {
    fearNotes.push(
      'بالنسبة للسنة الزيادة: هي سنة استثمار في لغة تالتة كاملة وشبكة دولية وشهادة معتمدة في مصر وأوروبا.',
    );
  }
  if (fearNotes.length > 0) {
    personalizedTurkeyBridgeAr += ` (${fearNotes.join(' · ')})`;
  }

  const recommendedStudyPitchAr =
    goalPickedId === 'business'
      ? 'البيزنس والقيادة بيبدأوا بالتحكم في وقتك وإنجاز هدفك اليومي بنفسك — وكل درس بتقفّله بيقوّي الـ 80% الأكاديمي للمنحة ويفتحلك كل أبواب النجاح!'
      : 'افتكر: تقييم المنحة التركية 80% منه أكاديمي (ومجموع الإعدادية بيفتحلك كمان STEM ومدارس WE) — كل درس بتقفّله النهارده بيكبّر اختياراتك!';

  return {
    completedRoundsCount: responses.completedRounds.length,
    isComplete: responses.completedRounds.length >= 4,
    topInclinations: [top1, top2].filter((x) => x.score > 0),
    allInclinations: sortedInclinations,
    topValuesAr,
    preferredStyle,
    preferredStyleAr,
    statedGoalAr,
    win2027Ar,
    mainBlockerId,
    mainBlockerAr,
    fatherDirectiveDoAr: directive.doAr,
    fatherDirectiveStopAr: directive.stopAr,
    turkeyAttractionAr,
    turkeyFearAr,
    personalizedGoalBannerAr,
    personalizedTurkeyBridgeAr,
    recommendedIntelOrder: primaryMeta.matchingIntelIds,
    recommendedStudyPitchAr,
    round1DetailsAr,
  };
}
