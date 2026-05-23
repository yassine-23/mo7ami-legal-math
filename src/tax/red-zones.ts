/**
 * Red-zone detection: cases where the v1 calculator can't (or shouldn't)
 * provide a precise net-salary number. The Tax Passport surfaces these as
 * a banner + a checklist + a recommendation to consult a professional.
 *
 * `severity: 'block'`  → no calculation rendered, only the warning.
 * `severity: 'warn'`   → calculation rendered with a caveat banner.
 *
 * Every entry carries FR + AR + EN translations (i18n parity for /case-prep/tax
 * v1.2.2 — 2026-05-21 ship). The UI picks the right field based on detected lang.
 */

import type { RedZone, TaxPassportInputs } from './types';
import { MAX_MONTHLY_SALARY_MAD, MIN_MONTHLY_SALARY_MAD, SMIG_2026_MONTHLY } from './constants';

const smigFmt = SMIG_2026_MONTHLY.toLocaleString('fr-FR');

export function detectRedZones(inputs: TaxPassportInputs): RedZone[] {
  const zones: RedZone[] = [];

  const monthlyGross = inputs.payFrequency === 'annual'
    ? inputs.grossSalary / 12
    : inputs.grossSalary;

  // ── Hard blocks: scenarios where we refuse to output a number ──────────────

  if (inputs.isPublicSector === 'yes') {
    zones.push({
      code: 'PUBLIC_SECTOR',
      severity: 'block',
      titleFr: 'Secteur public — calcul non supporté en v1',
      titleAr: 'القطاع العام — الحساب غير مدعوم في الإصدار 1',
      titleEn: 'Public sector — not supported in v1',
      explainerFr:
        'Le régime fiscal et social des fonctionnaires (cotisations CMR/RCAR, indemnités de représentation, primes spécifiques) diffère du secteur privé. Cette première version du Tax Passport est calibrée pour le salarié du secteur privé.',
      explainerAr:
        'النظام الضريبي والاجتماعي للموظفين العموميين (اشتراكات CMR/RCAR، تعويضات التمثيل، علاوات خاصة) يختلف عن القطاع الخاص. هذا الإصدار الأول مُعيَّر للموظف في القطاع الخاص.',
      explainerEn:
        'The fiscal and social regime for public-sector employees (CMR/RCAR contributions, representation allowances, specific bonuses) differs from the private sector. v1 of the Tax Passport is calibrated for private-sector employees only.',
      recommendationFr:
        'Consultez votre service des ressources humaines administratives ou un comptable habitué au secteur public pour le calcul de votre net.',
      recommendationAr:
        'استشر مصلحة الموارد البشرية الإدارية أو محاسبًا متعودًا على القطاع العام لحساب صافيك.',
      recommendationEn:
        'Contact your HR department or a chartered accountant familiar with the public sector for your net-pay computation.',
    });
  }

  if (inputs.hasMultipleEmployers === 'yes') {
    zones.push({
      code: 'MULTIPLE_EMPLOYERS',
      severity: 'block',
      titleFr: 'Plusieurs employeurs — calcul non supporté en v1',
      titleAr: 'أرباب عمل متعددون — الحساب غير مدعوم في الإصدار 1',
      titleEn: 'Multiple employers — not supported in v1',
      explainerFr:
        'Lorsque vous percevez des salaires de plusieurs employeurs la même année, l\'IR doit être recalculé en cumulant les revenus et en régularisant via la déclaration annuelle. Un calcul mono-employeur sous-estime l\'IR réel.',
      explainerAr:
        'عندما تتلقى رواتب من عدة أرباب عمل في نفس السنة، يجب إعادة حساب ضريبة الدخل بتجميع المداخيل وتسويتها عبر التصريح السنوي. الحساب أحادي رب العمل يقلل من قيمة الضريبة الفعلية.',
      explainerEn:
        'When you receive salaries from multiple employers in the same year, IR must be recomputed by aggregating incomes and reconciled via the annual return. A single-employer calculation understates the real IR.',
      recommendationFr:
        'Consultez un comptable pour préparer la régularisation de votre déclaration annuelle de revenus.',
      recommendationAr:
        'استشر محاسبًا لإعداد تسوية تصريحك السنوي للدخل.',
      recommendationEn:
        'Engage a chartered accountant to prepare the reconciliation of your annual income return.',
    });
  }

  if (inputs.hasForeignSalary === 'yes') {
    zones.push({
      code: 'FOREIGN_SALARY',
      severity: 'block',
      titleFr: 'Salaire de source étrangère — calcul non supporté en v1',
      titleAr: 'راتب من مصدر أجنبي — الحساب غير مدعوم في الإصدار 1',
      titleEn: 'Foreign-source salary — not supported in v1',
      explainerFr:
        'Les revenus de source étrangère perçus par un résident fiscal marocain obéissent aux conventions de non-double imposition et à des règles d\'attribution spécifiques. Le calcul ne peut pas être réduit au barème IR domestique sans ce contexte.',
      explainerAr:
        'المداخيل ذات المصدر الأجنبي التي يتقاضاها مقيم ضريبي مغربي تخضع لاتفاقيات تجنب الازدواج الضريبي وقواعد إسناد خاصة. لا يمكن اختزال الحساب في شطر ضريبة الدخل المحلي دون هذا السياق.',
      explainerEn:
        'Foreign-source income earned by a Moroccan tax resident is governed by double-taxation treaties and specific attribution rules. The calculation cannot be reduced to the domestic IR scale without that context.',
      recommendationFr:
        'Consultez un fiscaliste connaissant les conventions fiscales Maroc/pays d\'origine ou la documentation DGI sur la résidence fiscale.',
      recommendationAr:
        'استشر خبيرًا ضريبيًا يعرف الاتفاقيات الضريبية بين المغرب وبلد الأصل أو وثائق DGI حول الإقامة الضريبية.',
      recommendationEn:
        'Consult a tax specialist familiar with Morocco/origin-country tax treaties or DGI documentation on fiscal residency.',
    });
  }

  if (inputs.hasOtherIncome === 'yes') {
    zones.push({
      code: 'MIXED_INCOME',
      severity: 'block',
      titleFr: 'Revenus mixtes — calcul non supporté en v1',
      titleAr: 'مداخيل مختلطة — الحساب غير مدعوم في الإصدار 1',
      titleEn: 'Mixed income — not supported in v1',
      explainerFr:
        'Si vous percevez des revenus locatifs, des honoraires de freelance, des plus-values de cession de titres, ou tout autre revenu hors salaire, l\'IR global se calcule en agrégeant les catégories. Le simulateur mono-salarié n\'est pas applicable.',
      explainerAr:
        'إذا كنت تتلقى مداخيل إيجارية أو أتعاب عمل حر أو فوائض من تفويت سندات أو أي مدخول آخر خارج الراتب، فإن ضريبة الدخل الإجمالية تُحتسب بتجميع الفئات. هذا المحاكي للراتب وحده لا ينطبق.',
      explainerEn:
        'If you have rental income, freelance fees, capital gains from securities, or any other non-salary income, total IR is computed by aggregating categories. The salary-only simulator does not apply.',
      recommendationFr:
        'Consultez un comptable pour préparer votre déclaration annuelle multi-catégories.',
      recommendationAr:
        'استشر محاسبًا لإعداد تصريحك السنوي متعدد الفئات.',
      recommendationEn:
        'Consult a chartered accountant to prepare your multi-category annual return.',
    });
  }

  // ── Warnings: we still calculate but flag the result ──────────────────────

  if (inputs.cnssCovered === 'no') {
    zones.push({
      code: 'CNSS_NOT_COVERED',
      severity: 'warn',
      titleFr: 'Non déclaré à la CNSS',
      titleAr: 'غير مصرّح به في CNSS',
      titleEn: 'Not registered with CNSS',
      explainerFr:
        'Vous indiquez ne pas être affilié à la CNSS. La déclaration des salariés à la CNSS est obligatoire (loi 1-72-184). L\'absence de déclaration expose l\'employeur à des sanctions et vous prive de prestations (retraite, AMO, allocations familiales).',
      explainerAr:
        'تشير إلى أنك غير منخرط في CNSS. التصريح بالأجراء في CNSS إجباري (قانون 1-72-184). غياب التصريح يعرّض رب العمل لعقوبات ويحرمك من الخدمات (التقاعد، AMO، التعويضات العائلية).',
      explainerEn:
        'You indicate you\'re not registered with CNSS. Employee registration with CNSS is mandatory (Law 1-72-184). Non-registration exposes the employer to sanctions and deprives you of benefits (pension, AMO, family allowances).',
      recommendationFr:
        'Vérifiez votre situation sur le portail CNSS (mon compte assuré) et signalez tout manquement. Un avocat en droit social peut vous accompagner.',
      recommendationAr:
        'تحقق من وضعيتك عبر بوابة CNSS (حسابي كمؤمَّن) وبلّغ عن أي إخلال. يمكن لمحامٍ في قانون الشغل أن يرافقك.',
      recommendationEn:
        'Verify your status on the CNSS portal (my insured account) and report any irregularity. A labor-law attorney can assist you.',
    });
  }

  if (inputs.cnssCovered === 'unknown') {
    zones.push({
      code: 'CNSS_NOT_COVERED',
      severity: 'warn',
      titleFr: 'Affiliation CNSS non confirmée',
      titleAr: 'الانخراط في CNSS غير مؤكد',
      titleEn: 'CNSS affiliation unconfirmed',
      explainerFr:
        'Sans confirmation de votre affiliation CNSS, le calcul des cotisations sociales reste théorique.',
      explainerAr:
        'دون تأكيد انخراطك في CNSS، يبقى حساب الاشتراكات الاجتماعية نظريًا.',
      explainerEn:
        'Without confirmation of your CNSS affiliation, the social-contribution calculation remains theoretical.',
      recommendationFr:
        'Vérifiez votre numéro CNSS auprès de votre employeur ou sur le portail damancom.ma.',
      recommendationAr:
        'تحقق من رقم CNSS الخاص بك من رب العمل أو عبر بوابة damancom.ma.',
      recommendationEn:
        'Check your CNSS number with your employer or on the damancom.ma portal.',
    });
  }

  if (inputs.contractType === 'unknown') {
    zones.push({
      code: 'CONTRACT_UNKNOWN',
      severity: 'warn',
      titleFr: 'Type de contrat non précisé',
      titleAr: 'نوع العقد غير محدد',
      titleEn: 'Contract type not specified',
      explainerFr:
        'Selon le type de contrat (CDI, CDD, stage), certaines règles (préavis, indemnités, fiscalité du stage) varient. Le résultat est basé sur le cas standard.',
      explainerAr:
        'حسب نوع العقد (CDI, CDD، تدريب)، تختلف بعض القواعد (الإشعار المسبق، التعويضات، ضريبة التدريب). النتيجة مبنية على الحالة العادية.',
      explainerEn:
        'Depending on contract type (CDI, CDD, internship), some rules (notice period, indemnities, internship taxation) vary. The result is based on the standard case.',
      recommendationFr:
        'Vérifiez votre contrat ou demandez confirmation à votre employeur.',
      recommendationAr:
        'تحقق من عقدك أو اطلب التأكيد من رب العمل.',
      recommendationEn:
        'Check your contract or request confirmation from your employer.',
    });
  }

  if (inputs.firstJob === 'yes') {
    zones.push({
      code: 'FIRST_JOB_UNVERIFIED',
      severity: 'warn',
      titleFr: 'Premier emploi — exonérations spécifiques possibles',
      titleAr: 'أول وظيفة — إعفاءات خاصة ممكنة',
      titleEn: 'First job — specific exemptions possible',
      explainerFr:
        'Certaines mesures (exonération IR sur 36 premiers mois pour les premiers contrats sous conditions, dispositif "Awrach", "Forsa", incitations CDI premier emploi) peuvent réduire l\'IR. Ces régimes ne sont pas appliqués automatiquement dans cette v1.',
      explainerAr:
        'بعض الإجراءات (إعفاء من ضريبة الدخل على أول 36 شهرًا للعقود الأولى تحت شروط، برنامج "أوراش"، "فرصة"، تحفيزات CDI أول وظيفة) قد تخفض ضريبة الدخل. هذه الأنظمة غير مطبقة تلقائيًا في هذا الإصدار.',
      explainerEn:
        'Certain measures (IR exemption on the first 36 months for qualifying contracts, "Awrach", "Forsa" schemes, first-CDI incentives) may reduce IR. These regimes are not automatically applied in v1.',
      recommendationFr:
        'Demandez à votre employeur s\'il a déclaré une exonération à l\'embauche, ou consultez la DGI pour vérifier votre éligibilité.',
      recommendationAr:
        'اسأل رب العمل إن كان قد أعلن إعفاء عند التوظيف، أو راجع DGI للتحقق من أهليتك.',
      recommendationEn:
        'Ask your employer whether an exemption was declared at hiring, or check with DGI for your eligibility.',
    });
  }

  if (monthlyGross > 0 && monthlyGross < MIN_MONTHLY_SALARY_MAD) {
    // Below-SMIG inputs are flagged for the calculator's default full-time
    // private-sector scenario. The legal floor is hourly; part-time cases need
    // contracted hours before judging legality. The calculator still runs so a
    // user can audit a payslip, but the warning states the legal posture.
    zones.push({
      code: 'SALARY_OUTSIDE_TYPICAL_RANGE',
      severity: 'warn',
      titleFr: `Salaire inférieur au SMIG temps plein (${smigFmt} MAD/mois)`,
      titleAr: `راتب أدنى من SMIG للدوام الكامل (${smigFmt} درهم/شهر)`,
      titleEn: `Salary below full-time minimum wage (${smigFmt} MAD/month)`,
      explainerFr: `Pour un temps plein privé non agricole, le SMIG 2026 est estimé ici à ${smigFmt} MAD/mois (17,92 MAD/heure × 191 heures), sur la base du décret n° 2.25.983 publié au Bulletin officiel n° 7469. Payer un temps plein sous ce seuil est contraire au Code du Travail (Loi 65-99, art. 356). Pour un temps partiel, comparez le taux horaire et les heures contractuelles.`,
      explainerAr: `بالنسبة للعمل بدوام كامل في القطاع الخاص غير الفلاحي، يعتمد هذا الحساب SMIG 2026 بمبلغ ${smigFmt} درهم/شهر (17,92 درهم/ساعة × 191 ساعة)، بناء على المرسوم رقم 2.25.983 المنشور في الجريدة الرسمية عدد 7469. أداء أجرة دوام كامل دون هذا الحد مخالف لمدونة الشغل (قانون 65-99، المادة 356). في حالة الدوام الجزئي، يجب مقارنة الأجر بالساعة وعدد الساعات التعاقدية.`,
      explainerEn: `For a full-time private non-agricultural job, this calculator uses a 2026 SMIG anchor of ${smigFmt} MAD/month (17.92 MAD/hour × 191 hours), based on Decree No. 2.25.983 published in Official Bulletin No. 7469. Paying a full-time employee below that floor conflicts with the Labor Code (Law 65-99, Art. 356). For part-time work, compare the hourly rate and contracted hours.`,
      recommendationFr:
        'Vérifiez le salaire brut, les heures contractuelles et le bulletin de paie. Si un temps plein est déclaré sous le SMIG, signalez à l\'Inspection du Travail (anac.gov.ma) ou consultez un avocat en droit social.',
      recommendationAr:
        'تحقق من الأجر الإجمالي والساعات التعاقدية وورقة الأجر. إذا كان دوام كامل مصرحا به دون SMIG، أبلغ تفتيش الشغل (anac.gov.ma) أو استشر محاميا في قانون الشغل.',
      recommendationEn:
        'Verify gross pay, contracted hours, and the pay slip. If a full-time job is declared below SMIG, report it to the Labor Inspectorate (anac.gov.ma) or consult a labor-law attorney.',
    });
  }

  if (monthlyGross > MAX_MONTHLY_SALARY_MAD) {
    zones.push({
      code: 'SALARY_OUTSIDE_TYPICAL_RANGE',
      severity: 'warn',
      titleFr: 'Salaire au-delà de la plage typique du calculateur',
      titleAr: 'راتب يتجاوز النطاق العادي للحاسبة',
      titleEn: 'Salary beyond the calculator\'s typical range',
      explainerFr:
        'À ce niveau de rémunération, des éléments (stock-options, primes de performance, retenues à la source spécifiques) peuvent significativement modifier le net réel.',
      explainerAr:
        'في هذا المستوى من الأجر، يمكن لعناصر (خيارات الأسهم، علاوات الأداء، اقتطاعات من المنبع الخاصة) أن تعدّل بشكل ملحوظ الصافي الفعلي.',
      explainerEn:
        'At this compensation level, factors (stock options, performance bonuses, specific withholdings) can significantly alter the real net.',
      recommendationFr: 'Consultez un fiscaliste pour une simulation personnalisée.',
      recommendationAr: 'استشر خبيرًا ضريبيًا لمحاكاة شخصية.',
      recommendationEn: 'Consult a tax specialist for a personalized simulation.',
    });
  }

  return zones;
}

export function hasBlockingRedZone(zones: RedZone[]): boolean {
  return zones.some(z => z.severity === 'block');
}

/**
 * Helper: pick the right-language title/explainer/recommendation from a RedZone.
 * UI components import this so they don't have to switch on lang themselves.
 */
export function localizeRedZone(z: RedZone, lang: 'fr' | 'ar' | 'en') {
  if (lang === 'ar') return { title: z.titleAr, explainer: z.explainerAr, recommendation: z.recommendationAr };
  if (lang === 'en') return { title: z.titleEn, explainer: z.explainerEn, recommendation: z.recommendationEn };
  return { title: z.titleFr, explainer: z.explainerFr, recommendation: z.recommendationFr };
}
