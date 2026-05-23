/**
 * Notary calculator red-zone copy — title / explainer / recommendation
 * in FR / AR / EN for each NotaryRedZoneCode.
 *
 * Mirror of `severance/calculate.ts`'s REDZONE_COPY block, extracted to
 * its own file because the notary set is shorter and easier to maintain
 * in isolation. Imported by `calculate.ts` → `buildRedZone()`.
 */

import type { NotaryRedZoneCode } from './types';

export const NOTARY_REDZONE_COPY: Record<
  NotaryRedZoneCode,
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
  PROPERTY_TYPE_UNKNOWN: {
    titleFr: 'Classification du bien inconnue',
    titleAr: 'تصنيف العقار غير محدد',
    titleEn: 'Property classification unknown',
    explainerFr:
      "Le taux des droits d'enregistrement dépend de la classification du bien (logement social 1,5% / habitation 4% / terrain 5% / commercial 6%, CGI Art. 133). Sans cette information, le montant ne peut être chiffré.",
    explainerAr:
      'يتوقف معدل واجبات التسجيل على تصنيف العقار (سكن اجتماعي 1.5% / سكن 4% / أرض 5% / تجاري 6%، المادة 133 من المدونة العامة للضرائب). بدون هذه المعلومة، لا يمكن احتساب المبلغ.',
    explainerEn:
      'The registration-tax rate depends on the property classification (social housing 1.5% / residential 4% / land 5% / commercial 6%, CGI Art. 133). Without this, the amount cannot be computed.',
    recommendationFr:
      "Vérifiez la classification cadastrale du bien auprès de la Conservation Foncière ou consultez le titre foncier.",
    recommendationAr:
      'تحقق من تصنيف العقار لدى المحافظة العقارية أو راجع الرسم العقاري.',
    recommendationEn:
      'Verify the property classification with the Conservation Foncière or check the land title.',
  },
  VERY_HIGH_VALUE: {
    titleFr: 'Bien à très haute valeur — révision conseillée',
    titleAr: 'عقار ذو قيمة مرتفعة جداً — يُنصح بالمراجعة',
    titleEn: 'Very high-value property — review recommended',
    explainerFr:
      "La valeur du bien dépasse 1 000 000 MAD, seuil au-dessus duquel les frais cumulés et les enjeux fiscaux justifient une revue notariale et juridique approfondie. L'administration fiscale peut également réévaluer la valeur vénale.",
    explainerAr:
      'تتجاوز قيمة العقار 1,000,000 درهم، وهو الحد الذي تستوجب فوقه التكاليف التراكمية والمخاطر الضريبية مراجعة متعمقة من قبل الموثق والمستشار القانوني.',
    explainerEn:
      'Property value exceeds 1,000,000 MAD — the threshold above which cumulative fees and tax exposure justify a thorough notary + legal review.',
    recommendationFr:
      "Faire revoir le devis du notaire et l'acte par un avocat en droit immobilier avant signature. Vérifier également la cohérence du prix avec la valeur vénale administrative.",
    recommendationAr:
      'اعرض عرض الموثق والعقد على محامٍ مختص في القانون العقاري قبل التوقيع. تحقق أيضاً من توافق السعر مع القيمة الإدارية للعقار.',
    recommendationEn:
      "Have the notary's quote and the deed reviewed by a real-estate lawyer before signing. Also verify the price aligns with the administrative market value.",
  },
  COMMERCIAL_PROPERTY: {
    titleFr: 'Bien à usage commercial / professionnel',
    titleAr: 'عقار للاستخدام التجاري / المهني',
    titleEn: 'Commercial / professional property',
    explainerFr:
      "Le taux des droits d'enregistrement est de 6% pour les locaux commerciaux, industriels ou professionnels (CGI Art. 133). L'administration fiscale requalifie fréquemment des biens marginaux (mixte habitation/commerce, local converti) en commercial, ce qui peut augmenter la facture finale.",
    explainerAr:
      'معدل واجبات التسجيل هو 6% بالنسبة للمحلات التجارية والصناعية والمهنية (المادة 133). كثيراً ما تعيد الإدارة الضريبية تصنيف العقارات المختلطة كتجارية، مما قد يرفع التكلفة النهائية.',
    explainerEn:
      'Registration tax is 6% for commercial / industrial / professional premises (CGI Art. 133). The tax administration often re-classifies marginal properties (mixed-use, converted units) as commercial, which can raise the final bill.',
    recommendationFr:
      "Demander au notaire de confirmer le taux applicable avec le bureau d'enregistrement avant la signature. Documenter l'usage réel du bien.",
    recommendationAr:
      'اطلب من الموثق تأكيد المعدل المطبق مع مكتب التسجيل قبل التوقيع. وثّق الاستخدام الفعلي للعقار.',
    recommendationEn:
      'Ask the notary to confirm the applicable rate with the registration office before signing. Document the actual use of the property.',
  },
  FOREIGN_BUYER: {
    titleFr: "Acquéreur non-résident — formalités de change",
    titleAr: 'مشترٍ غير مقيم — إجراءات الصرف',
    titleEn: 'Non-resident buyer — currency-control formalities',
    explainerFr:
      "Les non-résidents doivent transférer les fonds d'achat via un compte en dirhams convertibles (compte étranger en dirhams) et faire la déclaration d'investissement auprès de l'Office des Changes. Cette formalité conditionne le rapatriement futur du produit de la revente.",
    explainerAr:
      'يجب على غير المقيمين تحويل أموال الشراء عبر حساب بالدراهم القابلة للتحويل وتقديم تصريح الاستثمار لدى مكتب الصرف. هذا الإجراء شرط لإعادة رأس المال لاحقاً عند البيع.',
    explainerEn:
      'Non-residents must transfer purchase funds through a convertible-dirham account and file an investment declaration with the Office des Changes. This is a prerequisite for repatriating future sale proceeds.',
    recommendationFr:
      "Préparer en amont l'attestation bancaire de transfert et la déclaration Office des Changes ; le notaire ne peut pas instrumenter sans ces pièces.",
    recommendationAr:
      'حضّر مسبقاً شهادة التحويل البنكي وتصريح مكتب الصرف ؛ لا يمكن للموثق إتمام العقد بدون هذه الوثائق.',
    recommendationEn:
      'Prepare the bank transfer certificate and Office des Changes declaration in advance — the notary cannot proceed without these documents.',
  },
  NEW_CONSTRUCTION_TVA_COMPLEXITY: {
    titleFr: 'Construction neuve (VEFA) — régime TVA',
    titleAr: 'بناء جديد (بيع على التصاميم) — نظام الضريبة على القيمة المضافة',
    titleEn: 'New construction (VEFA) — VAT regime',
    explainerFr:
      "Les ventes en l'état futur d'achèvement (VEFA) ou par un promoteur sont soumises à la TVA (20% sur le bâti, exonération sur le terrain). L'assiette des droits d'enregistrement et le détail des frais peuvent différer du régime standard, et le promoteur facture parfois certains frais en sus du prix.",
    explainerAr:
      'تخضع المبيعات بحالة الإنجاز المستقبلي أو من خلال مطور عقاري للضريبة على القيمة المضافة (20% على البناء، إعفاء على الأرض). قد يختلف وعاء واجبات التسجيل وتفاصيل المصاريف عن النظام العادي.',
    explainerEn:
      'VEFA or promoter-sold properties fall under VAT (20% on the construction, exemption on the land). The registration-tax base and the fee detail can differ from the standard regime, and promoters sometimes invoice extras on top of the price.',
    recommendationFr:
      "Demander un état détaillé des frais au promoteur et vérifier la décomposition TVA / droits / honoraires avec le notaire.",
    recommendationAr:
      'اطلب من المطور بياناً مفصلاً للمصاريف وتحقق من تفصيل الضريبة والواجبات والأتعاب مع الموثق.',
    recommendationEn:
      'Request a detailed fee statement from the promoter and verify the VAT / duties / honoraires split with the notary.',
  },
  MORTGAGE_LARGE_THRESHOLD: {
    titleFr: 'Hypothèque importante — frais bancaires additionnels',
    titleAr: 'رهن عقاري كبير — مصاريف بنكية إضافية',
    titleEn: 'Large mortgage — additional bank fees',
    explainerFr:
      "Au-delà de 500 000 MAD financés, les banques facturent souvent des frais de dossier, de mainlevée future et d'expertise en sus du 1% d'inscription d'hypothèque perçu par l'ANCFCC. Ces frais ne sont pas inclus dans le calcul affiché.",
    explainerAr:
      'فوق 500,000 درهم مموّل، تفرض البنوك عادةً مصاريف ملف وتقييم وإلغاء رهن لاحق إضافة إلى 1% المستحقة للوكالة العقارية. هذه المصاريف ليست مدرجة في الحساب أعلاه.',
    explainerEn:
      'Above 500,000 MAD financed, banks typically charge file fees, future mainlevée fees, and expertise fees on top of the 1% mortgage-inscription duty paid to ANCFCC. These bank fees are NOT included in the figure above.',
    recommendationFr:
      "Demander à la banque un récapitulatif détaillé des frais (HT et TTC) avant signature de l'offre de prêt.",
    recommendationAr:
      'اطلب من البنك ملخصاً مفصلاً للمصاريف (قبل وبعد الضريبة) قبل توقيع عرض القرض.',
    recommendationEn:
      'Request a detailed fee summary (HT and TTC) from the bank before signing the loan offer.',
  },
};
