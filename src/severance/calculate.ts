/**
 * Severance Calculator — Pure mathematical engine for the Moroccan
 * Indemnité de licenciement, anchored on Loi 65-99 (Code du Travail).
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * This file is part of the planned open-source release (MIT) at
 *   github.com/numen-labs/mo7ami-legal-math
 *
 * Mathematical correctness is the entire moat. Tests in __tests__/
 * lock every bracket boundary, every preavis tier, the damages cap, the
 * faute-grave gate, and the eligibility threshold.
 *
 * Design tenets baked in:
 *   1. Pure functions — no I/O, no async, no Date.now(); all dates are
 *      passed in as ISO strings.
 *   2. Source-of-truth from `lib/legal-anchors/` — never hardcoded.
 *   3. Citation-first — every output carries the LegalAnchor that
 *      produced it, so the PDF passport's Sources page is auto-generated.
 *   4. MCP-friendly — `SeveranceBreakdown` is plain JSON (no Date, no
 *      Map/Set, no class instances) and is the exact shape the MCP
 *      tool response returns.
 *   5. No optimistic numbers when blocked — if a red zone with
 *      severity='block' triggers, `calculation` is null in the passport.
 * ═══════════════════════════════════════════════════════════════════════════
 */

import {
  DAMAGES_CAP,
  DAMAGES_CAP_MONTHS,
  DAMAGES_MULTIPLIER,
  DAMAGES_MULTIPLIER_PER_YEAR,
  ELIGIBILITY_MIN_MONTHS,
  FAUTE_GRAVE_CAUSE_COUNT,
  HIGH_VALUE_LEAD_GEN_THRESHOLD_MAD,
  LEGAL_MONTHLY_HOURS,
  PREAVIS_TABLE,
  SEVERANCE_BRACKETS,
  SEVERANCE_ELIGIBILITY_MIN_MONTHS,
  SEVERANCE_IR_EXEMPTION_CAP,
  SEVERANCE_PASSPORT_VERSION,
  SEVERANCE_RATES_EDITION,
  WORKING_DAYS_PER_MONTH,
  WORKING_HOURS_PER_MONTH,
} from './constants';
import type {
  DamagesBreakdown,
  EmployeeCategory,
  IndemniteLegaleBreakdown,
  PreavisBreakdown,
  SeveranceBracketDetail,
  SeveranceBreakdown,
  SeveranceInputs,
  SeverancePassport,
  SeveranceRedZone,
  SeveranceRedZoneCode,
  SoldeDeToutCompteBreakdown,
} from './types';
import type { LegalAnchor } from '../legal-anchors';

const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/* ─── Date arithmetic (pure, UTC-anchored) ───────────────────────────── */

/**
 * Compute years of service as a decimal between dismissal and hire dates.
 * Uses 365.25 days/year to absorb leap years; this is the convention used
 * by Cour de Cassation rulings on continuous service computation.
 *
 * @returns decimal years (e.g. 12.18 for 12 years 2 months). Negative if
 *   dismissalDate precedes hireDate — caller must validate.
 */
export function computeYearsOfService(
  hireDateISO: string,
  dismissalDateISO: string
): number {
  const hire = new Date(`${hireDateISO}T00:00:00.000Z`);
  const dismissal = new Date(`${dismissalDateISO}T00:00:00.000Z`);
  if (Number.isNaN(hire.getTime()) || Number.isNaN(dismissal.getTime())) {
    return 0;
  }
  return (dismissal.getTime() - hire.getTime()) / MS_PER_YEAR;
}

/**
 * Months of service (decimal) — convenience for the < 6-month eligibility
 * gate from Art. 52 and the prorata-13th-month calculation.
 */
export function computeMonthsOfService(
  hireDateISO: string,
  dismissalDateISO: string
): number {
  return computeYearsOfService(hireDateISO, dismissalDateISO) * 12;
}

/**
 * Months elapsed in the dismissal year between Jan 1 and the dismissal
 * date — used to prorata a 13th-month bonus.
 */
export function computeMonthsServedThisYear(dismissalDateISO: string): number {
  const dismissal = new Date(`${dismissalDateISO}T00:00:00.000Z`);
  if (Number.isNaN(dismissal.getTime())) return 0;
  const yearStart = new Date(
    `${dismissal.getUTCFullYear()}-01-01T00:00:00.000Z`
  );
  return (dismissal.getTime() - yearStart.getTime()) / MS_PER_DAY / 30.4375;
}

/* ─── Rate helpers ───────────────────────────────────────────────────── */

/**
 * Hourly rate from monthly base salary using Art. 184's 191h/month.
 *
 *   hourly_rate = monthly_salary / 191
 *
 * Per Cour de Cassation jurisprudence, "monthly_salary" here includes
 * regular advantages (recurring bonuses, fringe benefits) but excludes
 * one-off bonuses, family allowances, and expense reimbursements. The
 * `regularBonusMonthly` input lets the caller add the regular component.
 */
export function computeHourlyRate(effectiveMonthlyBase: number): number {
  if (effectiveMonthlyBase <= 0) return 0;
  return effectiveMonthlyBase / LEGAL_MONTHLY_HOURS;
}

/**
 * Effective monthly base (gross + recurring bonus) — used as the rate
 * base for Art. 53 hourly conversion, Art. 41 damages, and preavis math.
 */
export function computeEffectiveMonthlyBase(inputs: SeveranceInputs): number {
  const gross = Math.max(0, inputs.monthlySalaryGross || 0);
  const bonus = Math.max(0, inputs.regularBonusMonthly || 0);
  return gross + bonus;
}

/* ─── Art. 53 — Indemnité légale de licenciement ─────────────────────── */

/**
 * Walk the 4 cumulative brackets and produce a per-bracket trail.
 *
 *   Tier 1 (0-5):   min(years, 5)               × 96  hours
 *   Tier 2 (5-10):  min(max(years-5, 0), 5)     × 144 hours
 *   Tier 3 (10-15): min(max(years-10, 0), 5)    × 192 hours
 *   Tier 4 (15+):   max(years-15, 0)            × 240 hours
 *
 * Returns null when the employee is ineligible (< 6 months service per
 * Art. 52). Returns 0-total when years <= 0.
 */
export function computeIndemniteLegale(
  inputs: SeveranceInputs,
  yearsOfService: number,
  effectiveMonthlyBase: number
): IndemniteLegaleBreakdown | null {
  if (yearsOfService * 12 < ELIGIBILITY_MIN_MONTHS) {
    return null;
  }

  const hourlyRate = computeHourlyRate(effectiveMonthlyBase);
  const brackets: SeveranceBracketDetail[] = [];
  let totalHours = 0;

  for (const anchor of SEVERANCE_BRACKETS) {
    const from = anchor.fromThreshold;
    const to = anchor.toThreshold; // null = +infinity
    const cap = to === null ? Infinity : to - from;
    const yearsApplied = Math.max(0, Math.min(yearsOfService - from, cap));
    if (yearsApplied <= 0) continue;

    const hoursPerYear = anchor.value;
    const hoursAccumulated = yearsApplied * hoursPerYear;
    const amountMAD = hoursAccumulated * hourlyRate;

    totalHours += hoursAccumulated;

    brackets.push({
      bracketLabel: anchorBracketLabel(anchor.anchorId),
      yearsApplied,
      hoursPerYear,
      hoursAccumulated,
      amountMAD,
      anchor,
    });
  }

  return {
    yearsOfService,
    hourlyRate,
    effectiveMonthlyBase,
    brackets,
    totalHours,
    totalAmount: totalHours * hourlyRate,
  };
}

function anchorBracketLabel(
  anchorId: string
): SeveranceBracketDetail['bracketLabel'] {
  if (anchorId.endsWith('bracket-1-5')) return '1-5y';
  if (anchorId.endsWith('bracket-6-10')) return '6-10y';
  if (anchorId.endsWith('bracket-11-15')) return '11-15y';
  return '16+y';
}

/* ─── Art. 41 / Décret 2-04-469 — Préavis ────────────────────────────── */

/**
 * Resolve which preavis-table entry applies based on category × seniority.
 *
 * The decree distinguishes only "cadres et assimilés" vs "employés et
 * ouvriers". Inputs of type 'employe' and 'ouvrier' both map to nonCadre.
 * 'unknown' is treated as nonCadre as a conservative default, BUT the red
 * zone CATEGORY_UNKNOWN flags this so the user is alerted.
 */
export function resolvePreavisAnchor(
  category: EmployeeCategory,
  yearsOfService: number
): LegalAnchor {
  const isCadre = category === 'cadre';
  const table = isCadre ? PREAVIS_TABLE.cadre : PREAVIS_TABLE.nonCadre;
  if (yearsOfService < 1) return table.lt1y;
  if (yearsOfService <= 5) return table.band_1_5y;
  return table.gt5y;
}

/**
 * Compute the preavis amount owed. Returns 0 when employer gave proper
 * notice. Returns the equivalent salary when employer skipped notice.
 *
 * For non-cadre with <1y of service, preavis is 8 DAYS (not months) —
 * we encode this via the anchor's unit field.
 */
export function computePreavis(
  inputs: SeveranceInputs,
  yearsOfService: number,
  effectiveMonthlyBase: number
): PreavisBreakdown {
  const anchor = resolvePreavisAnchor(inputs.category, yearsOfService);
  const isDays = anchor.unit === 'days';
  const durationMonths = isDays ? 0 : anchor.value;
  const durationDays = isDays ? anchor.value : 0;

  // Faute grave forfeits preavis (Art. 39 / Art. 61). Mutual termination
  // is outside the legal grid — assume 0 unless renegotiated.
  if (
    inputs.dismissalType === 'gross-fault' ||
    inputs.dismissalType === 'mutual'
  ) {
    return {
      durationMonths,
      durationDays,
      amount: 0,
      skippedReason:
        inputs.dismissalType === 'gross-fault'
          ? 'Faute grave — préavis non dû (Art. 39 / Art. 61 CT)'
          : 'Rupture amiable — préavis hors barème légal',
      anchor,
    };
  }

  if (inputs.preavisGiven === 'yes') {
    return {
      durationMonths,
      durationDays,
      amount: 0,
      skippedReason: "L'employeur a accordé le préavis légal — aucun complément dû",
      anchor,
    };
  }

  // preavisGiven === 'no' or 'unknown' (assume not given, flag red zone)
  const dailyRate = effectiveMonthlyBase / WORKING_DAYS_PER_MONTH;
  const amount =
    durationMonths * effectiveMonthlyBase + durationDays * dailyRate;

  return {
    durationMonths,
    durationDays,
    amount,
    skippedReason: null,
    anchor,
  };
}

/* ─── Art. 41 — Dommages et intérêts pour licenciement abusif ────────── */

/**
 * Damages payout for unjust dismissal. Only applicable when
 * dismissalType === 'unjust'. Capped at 36 months regardless of seniority.
 */
export function computeDamages(
  inputs: SeveranceInputs,
  yearsOfService: number,
  effectiveMonthlyBase: number
): DamagesBreakdown {
  const applicable = inputs.dismissalType === 'unjust';
  const monthsRequested = applicable
    ? Math.max(0, yearsOfService) * DAMAGES_MULTIPLIER
    : 0;
  const monthsAwarded = Math.min(monthsRequested, DAMAGES_CAP);
  const cappedAt36Months = monthsRequested > DAMAGES_CAP;
  const amount = applicable ? monthsAwarded * effectiveMonthlyBase : 0;

  return {
    applicable,
    monthsRequested,
    monthsAwarded,
    cappedAt36Months,
    amount,
    multiplierAnchor: DAMAGES_MULTIPLIER_PER_YEAR,
    capAnchor: DAMAGES_CAP_MONTHS,
  };
}

/* ─── Solde de tout compte (unused leave + prorata 13th month) ───────── */

export function computeSoldeDeToutCompte(
  inputs: SeveranceInputs,
  effectiveMonthlyBase: number
): SoldeDeToutCompteBreakdown {
  const unusedLeaveDays = Math.max(0, inputs.unusedLeaveDays || 0);
  const dailyRate = effectiveMonthlyBase / WORKING_DAYS_PER_MONTH;
  const unusedLeavePay = unusedLeaveDays * dailyRate;

  const isThirteenthApplicable = inputs.proratratThirteenthMonth === 'yes';
  const monthsServedThisYear = isThirteenthApplicable
    ? computeMonthsServedThisYear(inputs.dismissalDate)
    : 0;
  const thirteenthAmount = isThirteenthApplicable
    ? (monthsServedThisYear / 12) * effectiveMonthlyBase
    : 0;

  return {
    unusedLeaveDays,
    unusedLeaveDailyRate: dailyRate,
    unusedLeavePay,
    proratratThirteenthMonth: {
      applicable: isThirteenthApplicable,
      monthsServedThisYear,
      amount: thirteenthAmount,
    },
    total: unusedLeavePay + thirteenthAmount,
  };
}

/* ─── Red zones — block or warn ──────────────────────────────────────── */

interface RedZoneSeed {
  code: SeveranceRedZoneCode;
  severity: 'block' | 'warn';
  citationAnchors?: LegalAnchor[];
}

const REDZONE_COPY: Record<
  SeveranceRedZoneCode,
  {
    titleFr: string;
    titleAr: string;
    titleEn: string;
    explainerFr: string;
    explainerAr: string;
    explainerEn: string;
    recommendationFr: string;
    recommendationAr: string;
    recommendationEn: string;
  }
> = {
  INELIGIBLE_UNDER_6_MONTHS: {
    titleFr: "Moins de 6 mois d'ancienneté",
    titleAr: 'أقل من 6 أشهر من الأقدمية',
    titleEn: 'Less than 6 months of service',
    explainerFr:
      "L'article 52 du Code du Travail réserve l'indemnité légale aux salarié·e·s totalisant au moins 6 mois de service continu chez le même employeur.",
    explainerAr:
      'تنص المادة 52 من مدونة الشغل على أن تعويض الفصل لا يستحق إلا للأجير الذي أمضى على الأقل ستة أشهر من العمل المتواصل لدى نفس المشغل.',
    explainerEn:
      'Art. 52 of the Code du Travail reserves the legal indemnity for employees with at least 6 months of continuous service with the same employer.',
    recommendationFr:
      "Vérifiez avec le service paie les dates exactes d'embauche et de fin de contrat. Le préavis et les congés payés non pris restent dus.",
    recommendationAr:
      'تحقق من تواريخ الالتحاق وإنهاء العقد لدى مصلحة الأجور. مهلة الإخطار ورصيد العطلة السنوية يبقيان مستحقين.',
    recommendationEn:
      'Verify your exact hire and termination dates with payroll. Preavis and unused paid leave remain owed.',
  },
  GROSS_FAULT_ALLEGED: {
    titleFr: 'Faute grave invoquée par l\'employeur',
    titleAr: 'الخطأ الجسيم المنسوب من طرف المشغل',
    titleEn: 'Gross fault (faute grave) invoked by employer',
    explainerFr:
      "L'article 39 énumère 10 causes de faute grave. Si établies, elles privent du droit à l'indemnité, au préavis et aux dommages-intérêts. La charge de la preuve incombe à l'employeur devant le Tribunal social.",
    explainerAr:
      'تعدد المادة 39 من مدونة الشغل عشر حالات من الأخطاء الجسيمة. إذا ثبتت، تسقط حقوق التعويض والإخطار والتعويض عن الفصل التعسفي. عبء الإثبات يقع على المشغل أمام المحكمة الاجتماعية.',
    explainerEn:
      "Art. 39 enumerates 10 gross-fault causes. If proven, they forfeit severance, preavis, and damages. Burden of proof rests on the employer before the Tribunal social.",
    recommendationFr:
      "Consultez immédiatement un avocat en droit du travail. La qualification de faute grave est très souvent contestée et requalifiée par les tribunaux.",
    recommendationAr:
      'استشر فوراً محامياً مختصاً في قانون الشغل. وصف الخطأ بأنه جسيم يُطعن فيه في الغالب ويُعاد تكييفه قضائياً.',
    recommendationEn:
      'Consult a labor-law attorney immediately. The "gross fault" classification is frequently contested and reclassified by courts.',
  },
  CDD_CONTRACT: {
    titleFr: 'Contrat à durée déterminée (CDD)',
    titleAr: 'عقد محدد المدة',
    titleEn: 'Fixed-term contract (CDD)',
    explainerFr:
      "Les CDD relèvent d'un régime distinct (Art. 33 et suivants). En cas de rupture anticipée par l'employeur sans faute grave, l'indemnité spécifique au CDD s'applique.",
    explainerAr:
      'العقود محددة المدة تخضع لنظام خاص (المادة 33 وما يليها). إذا أنهى المشغل العقد قبل أوانه دون خطأ جسيم، يستحق الأجير تعويضاً خاصاً.',
    explainerEn:
      'Fixed-term contracts fall under a distinct regime (Art. 33+). Early termination by the employer without gross fault triggers a CDD-specific indemnity.',
    recommendationFr:
      "Cette version du calculateur couvre le CDI. Pour un CDD, demandez une revue par un avocat avant tout accord avec l'employeur.",
    recommendationAr:
      'هذه النسخة من الحاسبة مخصصة للعقود غير محددة المدة. لعقد محدد المدة، اطلب مراجعة من محامٍ قبل أي اتفاق مع المشغل.',
    recommendationEn:
      "This calculator covers CDI. For a CDD, request a lawyer review before any agreement with the employer.",
  },
  INTERNSHIP: {
    titleFr: 'Contrat de stage',
    titleAr: 'عقد تدريب',
    titleEn: 'Internship contract',
    explainerFr:
      "Les contrats de stage ne sont pas régis par les articles 52-60 du Code du Travail relatifs à l'indemnité de licenciement.",
    explainerAr:
      'عقود التدريب لا تخضع لمواد مدونة الشغل المتعلقة بتعويض الفصل (المواد 52-60).',
    explainerEn:
      "Internship contracts are not governed by Articles 52-60 of the Code du Travail on severance.",
    recommendationFr:
      "Consultez les clauses de votre convention de stage et l'employeur sur d'éventuelles indemnités prévues au contrat.",
    recommendationAr:
      'راجع بنود اتفاقية التدريب والمشغل بخصوص أي تعويضات منصوص عليها في العقد.',
    recommendationEn:
      'Review your internship agreement and discuss any contract-specified indemnities with the employer.',
  },
  PUBLIC_SECTOR: {
    titleFr: 'Secteur public — statut différent',
    titleAr: 'القطاع العام — نظام مختلف',
    titleEn: 'Public sector — different statute',
    explainerFr:
      "Les agent·e·s de l'État relèvent du Statut Général de la Fonction Publique, non du Code du Travail. Ce calculateur ne s'applique pas.",
    explainerAr:
      'موظفو الدولة يخضعون للنظام الأساسي للوظيفة العمومية، لا لمدونة الشغل. هذه الحاسبة لا تنطبق.',
    explainerEn:
      'Government employees fall under the Statut Général de la Fonction Publique, not the Code du Travail. This calculator does not apply.',
    recommendationFr:
      "Renseignez-vous auprès de votre Direction des Ressources Humaines ou d'un avocat spécialisé en droit administratif.",
    recommendationAr:
      'استفسر من مديرية الموارد البشرية أو من محامٍ مختص في القانون الإداري.',
    recommendationEn:
      'Inquire with your HR Directorate or a lawyer specialized in administrative law.',
  },
  CATEGORY_UNKNOWN: {
    titleFr: 'Catégorie professionnelle inconnue',
    titleAr: 'الفئة المهنية غير محددة',
    titleEn: 'Professional category unknown',
    explainerFr:
      "Le préavis dépend de votre catégorie (cadre, employé, ouvrier). Sans cette information, le montant ne peut être chiffré précisément.",
    explainerAr:
      'تختلف مدة الإخطار حسب الفئة (إطار، مستخدم، عامل). بدون هذه المعلومة، لا يمكن تحديد المبلغ بدقة.',
    explainerEn:
      'Preavis duration depends on your category (cadre, employé, ouvrier). Without this, the amount cannot be computed precisely.',
    recommendationFr:
      "Vérifiez votre catégorie sur votre fiche de paie ou votre contrat de travail.",
    recommendationAr: 'تحقق من فئتك المهنية من خلال شهادة العمل أو ورقة الأجر.',
    recommendationEn:
      'Verify your professional category on your payslip or employment contract.',
  },
  CONTRACT_UNKNOWN: {
    titleFr: 'Type de contrat inconnu',
    titleAr: 'نوع العقد غير محدد',
    titleEn: 'Contract type unknown',
    explainerFr:
      'Les règles applicables diffèrent entre CDI, CDD et stage. Sans cette précision, le calcul ne peut être fiabilisé.',
    explainerAr:
      'القواعد تختلف بين العقود غير محددة المدة والمحددة المدة والتدريب. بدون هذا التحديد، لا يمكن تأكيد الحساب.',
    explainerEn:
      'Rules differ between CDI, CDD, and internship. Without this, the calculation cannot be reliable.',
    recommendationFr: "Consultez votre contrat de travail pour identifier le type.",
    recommendationAr: 'راجع عقد العمل لتحديد نوع العقد.',
    recommendationEn: 'Consult your employment contract to identify the type.',
  },
  DISMISSAL_TYPE_UNKNOWN: {
    titleFr: 'Motif du licenciement non précisé',
    titleAr: 'سبب الفصل غير محدد',
    titleEn: 'Dismissal reason not specified',
    explainerFr:
      "Le calcul est effectué en supposant un licenciement légitime (sans dommages-intérêts). Si la rupture est en réalité abusive, vous pouvez prétendre à 1,5 mois de salaire par année d'ancienneté en plus.",
    explainerAr:
      'تم احتساب التعويضات على افتراض الفصل المشروع (دون تعويض عن الفصل التعسفي). إذا كان الفصل تعسفياً، يمكنك المطالبة بـ 1.5 شهراً من الأجر عن كل سنة من الأقدمية إضافة إلى ذلك.',
    explainerEn:
      'Calculation assumes a legitimate dismissal (no damages). If the termination was actually unjust, you may claim 1.5 months of salary per year of service on top.',
    recommendationFr:
      "Demandez à votre employeur la lettre de licenciement avec motif. C'est obligatoire en droit marocain.",
    recommendationAr:
      'اطلب من المشغل رسالة الفصل المتضمنة للمبرر. هذا إلزامي بمقتضى القانون المغربي.',
    recommendationEn:
      'Request the dismissal letter with stated reason from your employer. This is mandatory under Moroccan law.',
  },
  CONVENTION_COLLECTIVE_COVERED: {
    titleFr: "Convention collective applicable",
    titleAr: 'اتفاقية جماعية مطبقة',
    titleEn: 'Collective bargaining agreement applies',
    explainerFr:
      "Votre secteur peut être régi par une convention collective (banque, automobile, BTP, industrie) qui prévoit des indemnités supérieures au minimum légal. Le calcul affiché est le PLANCHER légal — votre droit réel pourrait être plus élevé.",
    explainerAr:
      'قد يكون قطاعك خاضعاً لاتفاقية جماعية (بنوك، سيارات، بناء، صناعة) تنص على تعويضات تفوق الحد الأدنى القانوني. الحساب الظاهر هو الحد الأدنى — قد يكون حقك الفعلي أعلى.',
    explainerEn:
      'Your sector may be covered by a CCT (banking, automotive, construction, industry) granting indemnities above the legal minimum. The figures shown are the legal FLOOR — your real entitlement may be higher.',
    recommendationFr:
      "Demandez à votre RH la convention collective sectorielle. Faites-la examiner par un avocat en droit du travail.",
    recommendationAr:
      'اطلب من قسم الموارد البشرية الاتفاقية الجماعية القطاعية، واعرضها على محامٍ مختص في قانون الشغل.',
    recommendationEn:
      'Request the sectoral CCT from HR. Have it reviewed by a labor-law attorney.',
  },
  MULTIPLE_EMPLOYERS: {
    titleFr: 'Plusieurs employeurs',
    titleAr: 'تعدد المشغلين',
    titleEn: 'Multiple employers',
    explainerFr:
      "La répartition des droits entre employeurs successifs ou simultanés relève d'analyses contractuelles complexes.",
    explainerAr:
      'توزيع الحقوق بين عدة مشغلين متعاقبين أو متزامنين يستوجب تحليلاً تعاقدياً متعمقاً.',
    explainerEn:
      'Apportionment between successive or simultaneous employers requires complex contractual analysis.',
    recommendationFr: "Consultez un avocat — le calcul standard ne couvre pas ce cas.",
    recommendationAr: 'استشر محامياً — الحساب القياسي لا يغطي هذه الحالة.',
    recommendationEn: 'Consult a lawyer — the standard calculation does not cover this.',
  },
  FOREIGN_SALARY: {
    titleFr: 'Salaire payé partiellement à l\'étranger',
    titleAr: 'جزء من الأجر مدفوع من الخارج',
    titleEn: 'Salary paid partially from abroad',
    explainerFr:
      "La base de calcul peut inclure des éléments en devises. Conversion, sourcing, et fiscalité interne s'ajoutent à l'analyse.",
    explainerAr:
      'قد يشمل أساس الاحتساب عناصر بالعملة الأجنبية. التحويل والمصدر والضريبة الداخلية تضاف للتحليل.',
    explainerEn:
      'The calculation base may include foreign-currency elements. Conversion, sourcing, and domestic taxation add to the analysis.',
    recommendationFr: "Faites valider par un avocat ou un expert fiscal.",
    recommendationAr: 'اعرض الحالة على محامٍ أو خبير ضريبي.',
    recommendationEn: 'Have this validated by a lawyer or tax expert.',
  },
  MUTUAL_TERMINATION: {
    titleFr: 'Rupture amiable / conventionnelle',
    titleAr: 'إنهاء بالتراضي',
    titleEn: 'Mutual / negotiated termination',
    explainerFr:
      "Les ruptures amiables sortent du barème légal. Le montant dépend de la négociation et de l'écrit signé.",
    explainerAr:
      'الإنهاء بالتراضي خارج النطاق القانوني العادي. المبلغ يتوقف على التفاوض والوثيقة الموقعة.',
    explainerEn:
      'Mutual terminations fall outside the legal grid. Amount depends on negotiation and the signed agreement.',
    recommendationFr:
      "Faites relire tout protocole d'accord par un avocat AVANT signature. Le calculateur indique le PLANCHER que vous quitteriez en signant moins.",
    recommendationAr:
      'اطلب مراجعة أي اتفاق من قبل محامٍ قبل التوقيع. الحاسبة تبين الحد الأدنى الذي تتنازل عنه إذا وقعت بأقل.',
    recommendationEn:
      'Have any settlement agreement reviewed by a lawyer BEFORE signing. The calculator shows the FLOOR you would forfeit by accepting less.',
  },
  HIGH_VALUE_THRESHOLD: {
    titleFr: 'Calcul à haute valeur — révision conseillée',
    titleAr: 'مبلغ مرتفع — يُنصح بالمراجعة',
    titleEn: 'High-value calculation — review recommended',
    explainerFr:
      "Le total dépasse 100 000 MAD. À ce niveau, des ajustements (convention collective, ancienneté contestée, primes régulières) peuvent matériellement modifier le résultat.",
    explainerAr:
      'يتجاوز المجموع 100,000 درهم. عند هذا الحد، قد تؤثر عوامل (الاتفاقية الجماعية، الأقدمية، العلاوات المنتظمة) ماديا على النتيجة.',
    explainerEn:
      'Total exceeds 100,000 MAD. At this level, adjustments (CCT, contested seniority, regular bonuses) can materially change the result.',
    recommendationFr:
      "Faire revoir ces chiffres par un avocat en droit du travail vérifié avant tout accord avec l'employeur.",
    recommendationAr: 'اطلب مراجعة المبالغ من محامٍ معتمد في قانون الشغل قبل أي اتفاق.',
    recommendationEn:
      'Have these figures reviewed by a verified labor-law attorney before any settlement with the employer.',
  },
  PREAVIS_STATUS_UNKNOWN: {
    titleFr: 'Préavis : statut incertain',
    titleAr: 'مهلة الإخطار: الوضع غير محسوم',
    titleEn: 'Preavis status uncertain',
    explainerFr:
      "Le calcul suppose que le préavis n'a pas été accordé. Si l'employeur l'a respecté, l'indemnité correspondante n'est pas due.",
    explainerAr:
      'يفترض الحساب أن مهلة الإخطار لم تمنح. إذا منحها المشغل فعلياً، فلا يستحق التعويض المقابل.',
    explainerEn:
      'Calculation assumes preavis was NOT given. If the employer respected it, the corresponding indemnity is not owed.',
    recommendationFr:
      "Confirmez auprès du service paie si la période de préavis a été effective.",
    recommendationAr: 'تأكد من مصلحة الأجور إذا تم تنفيذ مهلة الإخطار فعلياً.',
    recommendationEn: 'Confirm with payroll whether the preavis period was actually served.',
  },
};

function buildRedZone(
  seed: RedZoneSeed,
  citationAnchors: LegalAnchor[] = []
): SeveranceRedZone {
  const copy = REDZONE_COPY[seed.code];
  return {
    code: seed.code,
    severity: seed.severity,
    ...copy,
    citationAnchors: seed.citationAnchors ?? citationAnchors,
  };
}

/**
 * Walk the inputs + the computed breakdown and surface every applicable
 * red zone. Order matters — block-severity zones surface first.
 */
export function detectRedZones(
  inputs: SeveranceInputs,
  monthsOfService: number,
  grandTotal: number
): SeveranceRedZone[] {
  const zones: SeveranceRedZone[] = [];

  // BLOCK severity (no precise calc possible)
  if (monthsOfService < ELIGIBILITY_MIN_MONTHS) {
    zones.push(
      buildRedZone(
        { code: 'INELIGIBLE_UNDER_6_MONTHS', severity: 'block' },
        [SEVERANCE_ELIGIBILITY_MIN_MONTHS]
      )
    );
  }
  if (inputs.dismissalType === 'gross-fault') {
    zones.push(
      buildRedZone(
        { code: 'GROSS_FAULT_ALLEGED', severity: 'block' },
        [FAUTE_GRAVE_CAUSE_COUNT]
      )
    );
  }
  if (inputs.contractType === 'stage') {
    zones.push(buildRedZone({ code: 'INTERNSHIP', severity: 'block' }));
  }
  if (inputs.isPublicSector === 'yes') {
    zones.push(buildRedZone({ code: 'PUBLIC_SECTOR', severity: 'block' }));
  }
  if (inputs.category === 'unknown') {
    zones.push(buildRedZone({ code: 'CATEGORY_UNKNOWN', severity: 'block' }));
  }
  if (inputs.contractType === 'unknown') {
    zones.push(buildRedZone({ code: 'CONTRACT_UNKNOWN', severity: 'block' }));
  }

  // WARN severity (calc proceeds with caveats)
  if (inputs.contractType === 'cdd') {
    zones.push(buildRedZone({ code: 'CDD_CONTRACT', severity: 'warn' }));
  }
  if (inputs.dismissalType === 'unknown') {
    zones.push(buildRedZone({ code: 'DISMISSAL_TYPE_UNKNOWN', severity: 'warn' }));
  }
  if (inputs.conventionCollective === 'covered') {
    zones.push(
      buildRedZone({ code: 'CONVENTION_COLLECTIVE_COVERED', severity: 'warn' })
    );
  }
  if (inputs.hasMultipleEmployers === 'yes') {
    zones.push(buildRedZone({ code: 'MULTIPLE_EMPLOYERS', severity: 'warn' }));
  }
  if (inputs.hasForeignSalary === 'yes') {
    zones.push(buildRedZone({ code: 'FOREIGN_SALARY', severity: 'warn' }));
  }
  if (inputs.dismissalType === 'mutual') {
    zones.push(buildRedZone({ code: 'MUTUAL_TERMINATION', severity: 'warn' }));
  }
  if (inputs.preavisGiven === 'unknown') {
    zones.push(buildRedZone({ code: 'PREAVIS_STATUS_UNKNOWN', severity: 'warn' }));
  }
  if (grandTotal > HIGH_VALUE_LEAD_GEN_THRESHOLD_MAD) {
    zones.push(buildRedZone({ code: 'HIGH_VALUE_THRESHOLD', severity: 'warn' }));
  }

  return zones;
}

/* ─── Orchestrator — compute the full breakdown ─────────────────────── */

export function computeSeverance(inputs: SeveranceInputs): SeveranceBreakdown {
  const yearsOfService = computeYearsOfService(
    inputs.hireDate,
    inputs.dismissalDate
  );
  const monthsOfService = yearsOfService * 12;
  const isEligibleForIndemnite = monthsOfService >= ELIGIBILITY_MIN_MONTHS;
  const effectiveMonthlyBase = computeEffectiveMonthlyBase(inputs);

  // Sub-block computations
  const indemniteLegale =
    isEligibleForIndemnite && inputs.dismissalType !== 'gross-fault'
      ? computeIndemniteLegale(inputs, yearsOfService, effectiveMonthlyBase)
      : null;

  const preavis = computePreavis(inputs, yearsOfService, effectiveMonthlyBase);

  const damages = computeDamages(inputs, yearsOfService, effectiveMonthlyBase);

  const soldeDeToutCompte = computeSoldeDeToutCompte(
    inputs,
    effectiveMonthlyBase
  );

  // Totals
  const totalSeverancePackage =
    (indemniteLegale?.totalAmount ?? 0) + preavis.amount + damages.amount;
  const grandTotal = totalSeverancePackage + soldeDeToutCompte.total;
  const paymentMonths =
    inputs.monthlySalaryGross > 0
      ? grandTotal / inputs.monthlySalaryGross
      : 0;

  // Red zones (need the grandTotal for HIGH_VALUE_THRESHOLD)
  const redZones = detectRedZones(inputs, monthsOfService, grandTotal);

  // Citation list — deduplicated by anchorId
  const citations = collectCitations(indemniteLegale, preavis, damages, redZones);

  return {
    yearsOfService,
    monthsOfService,
    isEligibleForIndemnite,
    indemniteLegale,
    preavis,
    damages,
    soldeDeToutCompte,
    totalSeverancePackage,
    grandTotal,
    paymentMonths,
    citations,
    redZones,
  };
}

function collectCitations(
  indemnite: IndemniteLegaleBreakdown | null,
  preavis: PreavisBreakdown,
  damages: DamagesBreakdown,
  redZones: SeveranceRedZone[]
): LegalAnchor[] {
  const set = new Map<string, LegalAnchor>();
  if (indemnite) {
    for (const b of indemnite.brackets) set.set(b.anchor.anchorId, b.anchor);
  }
  set.set(preavis.anchor.anchorId, preavis.anchor);
  if (damages.applicable) {
    set.set(damages.multiplierAnchor.anchorId, damages.multiplierAnchor);
    set.set(damages.capAnchor.anchorId, damages.capAnchor);
  }
  // Tax exemption — surface on every result (it's the differentiator)
  set.set(
    SEVERANCE_IR_EXEMPTION_CAP.anchorId,
    SEVERANCE_IR_EXEMPTION_CAP
  );
  // Working hours basis — always cited (denominator of hourly rate)
  set.set(
    WORKING_HOURS_PER_MONTH.anchorId,
    WORKING_HOURS_PER_MONTH
  );
  // Red-zone-specific anchors
  for (const z of redZones) {
    for (const a of z.citationAnchors) set.set(a.anchorId, a);
  }
  return Array.from(set.values());
}

/* ─── Passport builder (the artifact returned to UI / MCP / API) ────── */

export function buildSeverancePassport(inputs: SeveranceInputs): SeverancePassport {
  const calculation = computeSeverance(inputs);
  const isBlocked = calculation.redZones.some((z) => z.severity === 'block');

  // Effective-range computation across cited anchors
  const effectiveDates = calculation.citations
    .map((c) => c.effectiveFrom)
    .filter(Boolean)
    .sort();
  const effectiveFrom = effectiveDates[0] ?? '2003-09-11';
  const effectiveTos = calculation.citations
    .map((c) => c.effectiveTo)
    .filter(Boolean) as string[];
  const effectiveTo = effectiveTos.length ? effectiveTos.sort()[0] : null;

  return {
    version: SEVERANCE_PASSPORT_VERSION,
    generatedAt: new Date().toISOString(),
    ratesEdition: SEVERANCE_RATES_EDITION,
    effectiveRange: { from: effectiveFrom, to: effectiveTo },
    inputsSummary: {
      hireDate: inputs.hireDate,
      dismissalDate: inputs.dismissalDate,
      category: inputs.category,
      monthlySalaryGross: inputs.monthlySalaryGross,
      dismissalType: inputs.dismissalType,
    },
    isBlocked,
    calculation: isBlocked ? null : calculation,
    assumptions: buildAssumptions(inputs, calculation),
    warnings: buildWarnings(calculation),
    citations: calculation.citations,
    questionsForPayroll: buildQuestionsForPayroll(inputs, calculation),
    privacyNotice:
      "Aucune donnée saisie n'est stockée par Mo7ami. Le calcul s'effectue intégralement dans votre navigateur.",
    disclaimer:
      "Ce calcul est une simulation indicative basée sur le Code du Travail (Loi 65-99) et ses textes d'application en vigueur en 2026. Il ne constitue pas un avis juridique. Pour tout litige ou négociation, consultez un avocat inscrit au barreau marocain.",
  };
}

function buildAssumptions(
  inputs: SeveranceInputs,
  calc: SeveranceBreakdown
): string[] {
  const out: string[] = [];
  out.push(
    `Service computé du ${inputs.hireDate} au ${inputs.dismissalDate} (${calc.yearsOfService.toFixed(2)} années).`
  );
  out.push(
    `Salaire de référence : ${(inputs.monthlySalaryGross + inputs.regularBonusMonthly).toLocaleString('fr-FR')} MAD/mois (base + primes régulières).`
  );
  out.push(
    `Heures de référence : ${LEGAL_MONTHLY_HOURS} heures/mois (Art. 184 CT, secteur privé non agricole).`
  );
  if (calc.damages?.applicable) {
    out.push(
      `Licenciement qualifié d'abusif : dommages = 1,5 mois × ${calc.yearsOfService.toFixed(2)} ans, plafonnés à 36 mois (Art. 41 CT).`
    );
  }
  if (calc.soldeDeToutCompte.proratratThirteenthMonth.applicable) {
    out.push(
      `13ème mois pro-raté : ${calc.soldeDeToutCompte.proratratThirteenthMonth.monthsServedThisYear.toFixed(1)} mois servis dans l'année du licenciement.`
    );
  }
  return out;
}

function buildWarnings(calc: SeveranceBreakdown): string[] {
  return calc.redZones
    .filter((z) => z.severity === 'warn')
    .map((z) => z.titleFr);
}

function buildQuestionsForPayroll(
  inputs: SeveranceInputs,
  calc: SeveranceBreakdown
): string[] {
  const q: string[] = [];
  q.push("Quelle est la date d'embauche officielle figurant sur votre registre du personnel ?");
  q.push(
    'Le salaire de référence utilisé inclut-il les primes régulières (rendement, performance) ?'
  );
  if (inputs.preavisGiven !== 'yes') {
    q.push("Le préavis légal a-t-il été effectivement servi ?");
  }
  if (inputs.proratratThirteenthMonth === 'unknown') {
    q.push('Un 13ème mois est-il prévu par votre convention collective ou usage interne ?');
  }
  if (calc.redZones.some((z) => z.code === 'CONVENTION_COLLECTIVE_COVERED')) {
    q.push(
      'Quelle est la convention collective sectorielle applicable et quelles indemnités prévoit-elle au-delà du minimum légal ?'
    );
  }
  q.push("L'indemnité versée bénéficiera-t-elle de l'exonération IR au titre de l'Art. 57-7° du CGI (plafond 1 000 000 MAD cumulés) ?");
  return q;
}

/* ─── MCP / API exports ──────────────────────────────────────────────── */

/**
 * Flat, MCP-ready response shape. Strips the SeverancePassport down to
 * what an LLM agent actually needs to cite in a user-facing answer.
 *
 * Used by `app/api/mcp/route.ts` (Phase D) and by `/api/case-prep/severance/compute` (Phase D).
 */
export interface SeveranceMcpResponse {
  inputs_summary: SeverancePassport['inputsSummary'];
  is_blocked: boolean;
  totals_mad: {
    indemnite_legale: number;
    preavis: number;
    damages: number;
    solde_de_tout_compte: number;
    severance_package: number;
    grand_total: number;
    payment_months_equivalent: number;
  } | null;
  bracket_breakdown:
    | Array<{
        label: string;
        years_in_bracket: number;
        hours_per_year: number;
        hours_accumulated: number;
        amount_mad: number;
        anchor_id: string;
      }>
    | null;
  rates_edition: string;
  effective_range: { from: string; to: string | null };
  red_zones: Array<{
    code: string;
    severity: 'block' | 'warn';
    title_fr: string;
    title_en: string;
    recommendation_fr: string;
    recommendation_en: string;
  }>;
  citations: Array<{
    anchor_id: string;
    label: string;
    article: string;
    source_url: string;
    effective_from: string;
  }>;
  version: string;
  disclaimer: string;
  verify_at_url: string;
}

/**
 * Convert a passport into the MCP/API response shape. Stable contract —
 * external integrations depend on this. Bump version on any breaking change.
 */
export function toMcpResponse(
  passport: SeverancePassport,
  baseUrl = 'https://mo7ami.ai'
): SeveranceMcpResponse {
  const c = passport.calculation;
  return {
    inputs_summary: passport.inputsSummary,
    is_blocked: passport.isBlocked,
    totals_mad: c
      ? {
          indemnite_legale: round2(c.indemniteLegale?.totalAmount ?? 0),
          preavis: round2(c.preavis?.amount ?? 0),
          damages: round2(c.damages?.amount ?? 0),
          solde_de_tout_compte: round2(c.soldeDeToutCompte.total),
          severance_package: round2(c.totalSeverancePackage),
          grand_total: round2(c.grandTotal),
          payment_months_equivalent: round2(c.paymentMonths),
        }
      : null,
    bracket_breakdown:
      c?.indemniteLegale?.brackets.map((b) => ({
        label: b.bracketLabel,
        years_in_bracket: round2(b.yearsApplied),
        hours_per_year: b.hoursPerYear,
        hours_accumulated: round2(b.hoursAccumulated),
        amount_mad: round2(b.amountMAD),
        anchor_id: b.anchor.anchorId,
      })) ?? null,
    rates_edition: passport.ratesEdition,
    effective_range: passport.effectiveRange,
    red_zones: passport.calculation?.redZones.map((z) => ({
      code: z.code,
      severity: z.severity,
      title_fr: z.titleFr,
      title_en: z.titleEn,
      recommendation_fr: z.recommendationFr,
      recommendation_en: z.recommendationEn,
    })) ?? (passport.isBlocked
      ? // when blocked, the calculation is null but we still want zones surfaced
        []
      : []),
    citations: passport.citations.map((a) => ({
      anchor_id: a.anchorId,
      label: a.label,
      article: a.articleOrReference ?? '',
      source_url: a.sourceUrl,
      effective_from: a.effectiveFrom,
    })),
    version: passport.version,
    disclaimer: passport.disclaimer,
    verify_at_url: `${baseUrl}/case-prep/severance${buildPermalinkSuffix(passport.inputsSummary)}`,
  };
}

function buildPermalinkSuffix(
  summary: SeverancePassport['inputsSummary']
): string {
  const params = new URLSearchParams();
  params.set('h', summary.hireDate);
  params.set('e', summary.dismissalDate);
  params.set('c', summary.category);
  params.set('s', String(summary.monthlySalaryGross));
  params.set('t', summary.dismissalType);
  return `?${params.toString()}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
