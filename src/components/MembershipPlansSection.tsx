import React, { useState } from 'react';
import { Check, Flame, Zap, ShieldCheck, CreditCard, Copy } from 'lucide-react';
import { MembershipPlansData, MembershipPlan, PaymentInfo } from '../types/fitness';
import { useLanguage } from '../context/LanguageContext';
import { getPlanCalculatedDurations } from '../lib/planPricing';

interface MembershipPlansSectionProps {
  data: MembershipPlansData;
  paymentInfo?: PaymentInfo;
  onSelectPlan: (plan: MembershipPlan) => void;
}

interface PlanCardProps {
  plan: MembershipPlan;
  index: number;
  isHighlighted: boolean;
  onSelectPlan: (plan: MembershipPlan) => void;
  isRTL: boolean;
  t: any;
}

const PlanCard: React.FC<PlanCardProps> = ({
  plan,
  index,
  isHighlighted,
  onSelectPlan,
  isRTL,
  t,
}) => {
  const calculatedDurations = getPlanCalculatedDurations(plan, isRTL);
  
  // Find default duration index
  const defaultIdx = calculatedDurations.findIndex((d) => d.isDefault);
  const initialIndex = defaultIdx >= 0 ? defaultIdx : Math.min(2, calculatedDurations.length - 1);
  const [selectedDurationIndex, setSelectedDurationIndex] = useState(Math.max(0, initialIndex));

  const activeDuration = calculatedDurations[selectedDurationIndex] || calculatedDurations[0];

  // Direct database fields - Never overridden by demo data
  const planName = plan.name;
  const planBadge = plan.badgeText;
  const planDesc = plan.description;
  const planFeatures = Array.isArray(plan.features) ? plan.features : [];
  const planImage = plan.imageUrl || plan.image;

  const handleCtaClick = () => {
    // Send selected plan with active duration and price details
    onSelectPlan({
      ...plan,
      name: planName,
      duration: activeDuration?.displayLabel || plan.duration,
      price: activeDuration?.formattedSellingPrice || plan.price,
      originalPrice: activeDuration?.hasDiscount ? activeDuration.formattedRegularPrice : plan.originalPrice,
      defaultDurationMonths: activeDuration?.months || plan.defaultDurationMonths,
    });
  };

  return (
    <div
      className={`relative flex flex-col justify-between rounded-xl overflow-hidden transition-all duration-300 ${
        isHighlighted
          ? 'bg-neutral-900/95 border-2 border-[#EF4444] shadow-[0_0_35px_rgba(239,68,68,0.18)] scale-[1.01] z-10'
          : 'bg-[#121212] border border-neutral-800 hover:border-neutral-700 hover:shadow-xl'
      }`}
    >
      {/* Popular / Best Value Badge */}
      {planBadge && (
        <div className={`absolute top-4 ${isRTL ? 'right-6' : 'left-6'} z-20`}>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black tracking-widest uppercase shadow-md ${
              isHighlighted
                ? 'bg-[#DC2626] text-white shadow-[0_0_15px_rgba(239,68,68,0.4)]'
                : 'bg-neutral-900/90 text-[#EF4444] border border-[#EF4444]/40 backdrop-blur-sm'
            }`}
          >
            <Flame className="w-3.5 h-3.5 fill-current" />
            {planBadge}
          </span>
        </div>
      )}

      {/* Package Image Header Banner (If Provided) */}
      {planImage && (
        <div className="relative w-full h-48 sm:h-52 overflow-hidden bg-neutral-900 group">
          <img
            src={planImage}
            alt={planName}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121212] via-[#121212]/50 to-transparent" />
        </div>
      )}

      <div className={`p-6 sm:p-8 flex flex-col flex-1 justify-between ${planImage ? 'pt-2' : ''}`}>
        <div>
          {/* Plan Header */}
          <div className="pb-4 border-b border-neutral-800/80 pt-1">
            <span className="text-xs font-bold tracking-widest text-[#EF4444] uppercase block">
              {planName}
            </span>

            {/* Duration Selector Tabs (if multiple durations exist) */}
            {calculatedDurations.length > 1 && (
              <div className="mt-3.5 mb-4">
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1.5">
                  {isRTL ? 'اختر مدة الاشتراك:' : 'Select Duration:'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {calculatedDurations.map((dur, dIdx) => {
                    const isDurSelected = selectedDurationIndex === dIdx;
                    return (
                      <button
                        key={dur.id || dIdx}
                        type="button"
                        onClick={() => setSelectedDurationIndex(dIdx)}
                        className={`px-2.5 py-1.5 rounded-sm text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          isDurSelected
                            ? 'bg-[#DC2626] text-white font-extrabold shadow-sm'
                            : 'bg-neutral-900 border border-neutral-700/80 text-neutral-300 hover:border-neutral-500 hover:text-white'
                        }`}
                      >
                        <span>{dur.displayLabel}</span>
                        {dur.hasDiscount && (
                          <span
                            className={`text-[10px] font-black px-1.5 py-0.2 rounded-full ${
                              isDurSelected
                                ? 'bg-black text-[#EF4444]'
                                : 'bg-[#EF4444]/20 text-[#EF4444]'
                            }`}
                          >
                            {isRTL ? dur.discountBadgeAr : dur.discountBadge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Pricing Presentation */}
            <div className="mt-3 pt-3 border-t border-neutral-800/60">
              {/* 1. Duration Name */}
              <h3 className="font-heading font-black text-2xl sm:text-3xl text-white tracking-wide uppercase">
                {activeDuration?.displayLabel || plan.duration}
              </h3>

              {/* 2. Regular Strikethrough Price */}
              {activeDuration?.hasDiscount ? (
                <div className="mt-1.5">
                  <span className="text-base sm:text-lg text-neutral-400 font-bold line-through tracking-tight">
                    {activeDuration.strikethroughDisplay}
                  </span>
                </div>
              ) : plan.originalPrice ? (
                <div className="mt-1.5">
                  <span className="text-base sm:text-lg text-neutral-400 font-bold line-through tracking-tight">
                    /{plan.originalPrice}/
                  </span>
                </div>
              ) : (
                <div className="mt-1 text-xs text-neutral-400 font-medium">
                  {isRTL ? 'السعر الأساسي' : 'Standard Rate'}
                </div>
              )}

              {/* 3. Final Selling Price & Discount Badge */}
              <div className="mt-1 flex items-baseline flex-wrap gap-2.5 sm:gap-3">
                <span className="font-heading font-black text-4xl sm:text-5xl text-[#EF4444] tracking-tight">
                  {activeDuration?.formattedSellingPrice || plan.price}
                </span>

                {activeDuration?.hasDiscount && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-black bg-[#DC2626] text-white shadow-md uppercase tracking-wider">
                    {isRTL ? activeDuration.discountBadgeAr : activeDuration.discountBadge}
                  </span>
                )}
              </div>

              {/* Savings Callout */}
              {activeDuration?.hasDiscount && (
                <p className="text-[11px] font-bold text-neutral-400 mt-1">
                  {isRTL
                    ? `وفرت ${activeDuration.formattedDiscountAmount} مع باقة الـ ${activeDuration.displayLabel}`
                    : `You save ${activeDuration.formattedDiscountAmount} with ${activeDuration.displayLabel}`}
                </p>
              )}
            </div>
          </div>

          {/* Plan Description */}
          {planDesc && (
            <p className="text-sm text-neutral-300 mt-4 leading-relaxed">
              {planDesc}
            </p>
          )}

          {/* Features List with Red Checks */}
          {planFeatures.length > 0 && (
            <div className="space-y-3 pt-5 pb-6">
              <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-widest">
                {t.plans.includedTitle}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {planFeatures.map((feature: string, fIdx: number) => (
                  <div key={fIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-200">
                    <div className="w-4 h-4 rounded-full bg-[#EF4444]/20 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-[#EF4444] stroke-[3]" />
                    </div>
                    <span className="font-medium leading-tight">{feature}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Red CTA Button */}
        <div className="pt-4 mt-auto border-t border-neutral-800/60">
          <button
            onClick={handleCtaClick}
            className={`w-full py-4 px-6 rounded-sm font-heading font-black text-base sm:text-lg tracking-wider uppercase transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 ${
              isHighlighted
                ? 'bg-[#DC2626] hover:bg-[#EF4444] active:scale-98 text-white shadow-[0_0_20px_rgba(239,68,68,0.35)]'
                : 'bg-neutral-800 hover:bg-[#DC2626] active:scale-98 text-white hover:text-white border border-neutral-700 hover:border-[#EF4444]'
            }`}
          >
            <span>
              {isRTL
                ? `اشترك في ${activeDuration?.displayLabel || plan.name}`
                : `JOIN ${activeDuration?.displayLabel || plan.name}`}
            </span>
            <span className="text-lg">{isRTL ? '←' : '→'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const MembershipPlansSection: React.FC<MembershipPlansSectionProps> = ({
  data,
  paymentInfo,
  onSelectPlan,
}) => {
  const { t, isRTL } = useLanguage();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (key: string, value: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  // Render all active plans from database
  const plans = Array.isArray(data?.plans) ? data.plans : [];

  return (
    <section id="membership-plans" className="relative py-20 sm:py-28 bg-[#0b0b0b] border-t border-b border-neutral-800/80 overflow-hidden">
      {/* Background Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#EF4444]/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-neutral-900 border border-neutral-800 text-[#EF4444] text-xs font-bold tracking-widest uppercase mb-3 rounded-full">
            <Zap className="w-3.5 h-3.5 text-[#EF4444]" />
            <span>{t.plans.badge}</span>
          </div>

          <h2 className="font-heading font-black text-4xl sm:text-5xl md:text-6xl text-white tracking-tight uppercase">
            {data.sectionTitle || t.plans.sectionTitle}
          </h2>

          <p className="text-xs sm:text-sm md:text-base text-neutral-400 font-semibold tracking-wider uppercase mt-3 max-w-2xl mx-auto">
            {data.subtitle || t.plans.subtitle}
          </p>

          <div className="w-20 h-1 bg-[#EF4444] mx-auto mt-4" />
        </div>

        {/* PLANS GRID: 2 Plans per row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 items-stretch max-w-5xl mx-auto">
          {plans.map((plan, index) => {
            const isHighlighted = plan.isPopular;
            return (
              <PlanCard
                key={plan.id || index}
                plan={plan}
                index={index}
                isHighlighted={Boolean(isHighlighted)}
                onSelectPlan={onSelectPlan}
                isRTL={isRTL}
                t={t}
              />
            );
          })}
        </div>

        {/* Payment & Transfer Info Card (Visible when enabled in Admin Dashboard) */}
        {paymentInfo?.enabled && (
          <div className="mt-10 max-w-4xl mx-auto bg-neutral-900/85 border border-neutral-800 rounded-xl p-6 sm:p-7 shadow-xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-sm bg-[#DC2626] text-white flex items-center justify-center">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-heading font-black text-lg sm:text-xl text-white uppercase">
                    {paymentInfo.title || (isRTL ? 'طرق الدفع والتحويل المتاحة' : 'Payment & Transfer Methods')}
                  </h3>
                  {paymentInfo.subtitle && (
                    <p className="text-xs text-neutral-400">{paymentInfo.subtitle}</p>
                  )}
                </div>
              </div>
              {paymentInfo.currencyConversionRate && (
                <span className="text-xs font-mono font-bold text-[#EF4444] bg-black/70 border border-neutral-800 px-3 py-1.5 rounded">
                  {paymentInfo.currencyConversionRate}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {paymentInfo.instapayAddress && (
                <div className="bg-black/70 border border-neutral-800 p-3.5 rounded-md flex items-center justify-between gap-2">
                  <div>
                    <span className="text-neutral-400 block text-[11px] font-bold">InstaPay</span>
                    <span className="text-white font-mono font-bold" dir="ltr">{paymentInfo.instapayAddress}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('instapay', paymentInfo.instapayAddress!)}
                    className="px-2.5 py-1 bg-neutral-800 hover:bg-[#DC2626] text-neutral-200 hover:text-white rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedKey === 'instapay' ? (isRTL ? 'تم النسخ' : 'Copied') : (isRTL ? 'نسخ' : 'Copy')}</span>
                  </button>
                </div>
              )}

              {paymentInfo.vodafoneCashNumber && (
                <div className="bg-black/70 border border-neutral-800 p-3.5 rounded-md flex items-center justify-between gap-2">
                  <div>
                    <span className="text-neutral-400 block text-[11px] font-bold">
                      {isRTL ? 'فودافون كاش / المحافظ الإلكترونية' : 'Vodafone Cash / Wallets'}
                    </span>
                    <span className="text-white font-mono font-bold" dir="ltr">{paymentInfo.vodafoneCashNumber}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('vfcash', paymentInfo.vodafoneCashNumber!)}
                    className="px-2.5 py-1 bg-neutral-800 hover:bg-[#DC2626] text-neutral-200 hover:text-white rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedKey === 'vfcash' ? (isRTL ? 'تم النسخ' : 'Copied') : (isRTL ? 'نسخ' : 'Copy')}</span>
                  </button>
                </div>
              )}

              {(paymentInfo.bankName || paymentInfo.bankAccountNumber || paymentInfo.bankIban) && (
                <div className="sm:col-span-2 bg-black/70 border border-neutral-800 p-3.5 rounded-md space-y-1.5">
                  <span className="text-[#EF4444] block text-[11px] font-bold">
                    {isRTL ? 'التحويل البنكي' : 'Bank Transfer'}
                  </span>
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-neutral-200">
                    {paymentInfo.bankName && <span>{paymentInfo.bankName}</span>}
                    {paymentInfo.accountHolderName && <span>{paymentInfo.accountHolderName}</span>}
                    {paymentInfo.bankAccountNumber && (
                      <span className="font-mono" dir="ltr">Acc: {paymentInfo.bankAccountNumber}</span>
                    )}
                    {paymentInfo.bankIban && (
                      <span className="font-mono" dir="ltr">IBAN: {paymentInfo.bankIban}</span>
                    )}
                  </div>
                </div>
              )}

              {paymentInfo.fawryNumber && (
                <div className="bg-black/70 border border-neutral-800 p-3.5 rounded-md">
                  <span className="text-neutral-400 block text-[11px] font-bold">Fawry</span>
                  <span className="text-white font-mono font-bold" dir="ltr">{paymentInfo.fawryNumber}</span>
                </div>
              )}

              {paymentInfo.paypalEmail && (
                <div className="bg-black/70 border border-neutral-800 p-3.5 rounded-md">
                  <span className="text-neutral-400 block text-[11px] font-bold">PayPal</span>
                  <span className="text-white font-mono font-bold" dir="ltr">{paymentInfo.paypalEmail}</span>
                </div>
              )}
            </div>

            {(paymentInfo.transferInstructions || paymentInfo.notes) && (
              <div className="text-xs text-neutral-300 bg-black/50 border border-neutral-800/80 p-3.5 rounded space-y-1">
                {paymentInfo.transferInstructions && <p>{paymentInfo.transferInstructions}</p>}
                {paymentInfo.notes && <p className="text-neutral-400">{paymentInfo.notes}</p>}
              </div>
            )}
          </div>
        )}

        {/* Guarantee Banner */}
        <div className="mt-14 max-w-2xl mx-auto bg-neutral-900/60 border border-neutral-800 p-4 sm:p-5 rounded-md flex items-center justify-center gap-4 text-center">
          <ShieldCheck className="w-6 h-6 text-[#EF4444] shrink-0" />
          <p className="text-xs sm:text-sm text-neutral-300 font-medium">
            <strong className="text-white">{t.plans.guaranteeTitle}</strong> {t.plans.guaranteeText}
          </p>
        </div>
      </div>
    </section>
  );
};
