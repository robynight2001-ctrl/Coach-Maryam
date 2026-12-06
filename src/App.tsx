/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useSiteConfig } from './hooks/useSiteConfig';
import { useCustomers } from './hooks/useCustomers';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { AboutCoachSection } from './components/AboutCoachSection';
import { CalorieCalculatorSection } from './components/CalorieCalculatorSection';
import { MembershipPlansSection } from './components/MembershipPlansSection';
import { TransformationsSection } from './components/TransformationsSection';
import { GetInTouchSection } from './components/GetInTouchSection';
import { FooterSection } from './components/FooterSection';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLoginModal } from './components/AdminLoginModal';
import { PlanCheckoutModal } from './components/PlanCheckoutModal';
import { LegalModal } from './components/LegalModal';
import { MembershipPlan } from './types/fitness';
import { useLanguage } from './context/LanguageContext';

export default function App() {
  const { isRTL, logoUrl } = useLanguage();
  const {
    config,
    loading: configLoading,
    isCloudInitialized,
    syncStatus,
    syncError,
    hasSavedNotice,
    hasUnsavedChanges,
    updateHero,
    updateAbout,
    updateSubscription,
    updateCalculator,
    updatePlans,
    updateTransformations,
    deleteTransformation,
    updateChoices,
    updateContact,
    updateFooter,
    updatePaymentInfo,
    saveAllChangesImmediately,
    retrySave,
    flushPendingSave,
    resetToDefaults,
    exportConfigJSON,
    importConfigJSON,
  } = useSiteConfig();

  const {
    customers,
    loading: customersLoading,
    error: customersError,
    addCustomer,
    updateCustomerStatus,
    deleteCustomer,
  } = useCustomers();

  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isDashboardOpen, setIsDashboardOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string | undefined>(undefined);
  const [legalModalType, setLegalModalType] = useState<'terms' | 'privacy' | 'support' | null>(null);

  const handleOpenAdminSettings = () => {
    if (isAdminAuthenticated) {
      setIsDashboardOpen(true);
    } else {
      setIsAdminLoginOpen(true);
    }
  };

  const handleLoginSuccess = () => {
    setIsAdminAuthenticated(true);
    setIsAdminLoginOpen(false);
    setIsDashboardOpen(true);
  };

  const handleCloseDashboard = async () => {
    await flushPendingSave();
    setIsDashboardOpen(false);
  };

  const handleAdminLogout = async () => {
    await flushPendingSave();
    setIsAdminAuthenticated(false);
    setIsDashboardOpen(false);
  };

  const handleOpenCheckout = (planId?: string) => {
    setSelectedPlanId(planId);
    setIsCheckoutOpen(true);
  };

  const handleSelectPlan = (plan: MembershipPlan) => {
    setSelectedPlanId(plan.id);
    setIsCheckoutOpen(true);
  };

  if (configLoading) {
    return (
      <div className={`min-h-screen bg-[#0b0b0b] text-neutral-100 flex flex-col items-center justify-center p-6 ${isRTL ? "font-['Cairo',sans-serif]" : "font-['Montserrat',sans-serif]"}`}>
        <img
          src={logoUrl}
          alt="Coach Maryam"
          className="h-16 w-auto object-contain mb-5 animate-pulse drop-shadow-[0_0_20px_rgba(239,68,68,0.4)]"
          referrerPolicy="no-referrer"
        />
        <div className="w-8 h-8 border-2 border-[#EF4444] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs sm:text-sm text-neutral-400 font-semibold tracking-wider uppercase">
          {isRTL ? 'جاري تحميل أحدث البيانات من قاعدة البيانات المركزية...' : 'Loading shared coaching data...'}
        </p>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-[#0b0b0b] text-neutral-100 flex flex-col ${isRTL ? "font-['Cairo',sans-serif]" : "font-['Montserrat',sans-serif]"} selection:bg-[#DC2626] selection:text-white`}>
      {/* Top Navbar */}
      <Navbar
        config={config}
        onOpenCheckout={() => handleOpenCheckout()}
      />

      {/* Main Sections Stacked in Exact Requested Reference Order */}
      <main className="flex-1 w-full overflow-x-hidden">
        {/* 1. HERO / TOP BANNER */}
        <HeroSection
          data={config.hero}
          onJoinClick={() => handleOpenCheckout()}
        />

        {/* 2. WHO IS COACH MARYAM */}
        <AboutCoachSection
          data={config.about}
          onJoinClick={() => handleOpenCheckout()}
        />

        {/* 3. CALORIE CALCULATOR */}
        <CalorieCalculatorSection
          data={config.calculator}
          onJoinClick={() => handleOpenCheckout()}
        />

        {/* 4. MEMBERSHIP PLANS (2 Plans per Row) */}
        <MembershipPlansSection
          data={config.plans}
          paymentInfo={config.paymentInfo}
          onSelectPlan={handleSelectPlan}
        />

        {/* 5. CLIENT TRANSFORMATIONS (Full-Width Animated Scrolling Banner) */}
        <TransformationsSection
          data={config.transformations}
          onJoinClick={() => handleOpenCheckout()}
        />

        {/* 6. GET IN TOUCH TODAY */}
        <GetInTouchSection
          data={config.contact}
        />
      </main>

      {/* 7. FOOTER WITH SETTINGS BUTTON */}
      <FooterSection
        data={config.footer}
        onOpenDashboard={handleOpenAdminSettings}
        onOpenLegal={(type) => setLegalModalType(type)}
      />

      {/* SECURE ADMIN LOGIN MODAL */}
      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        onClose={() => setIsAdminLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />

      {/* ADMIN CMS DASHBOARD MODAL */}
      <AdminDashboard
        isOpen={isDashboardOpen}
        onClose={handleCloseDashboard}
        onLogout={handleAdminLogout}
        syncStatus={syncStatus}
        syncError={syncError}
        isCloudInitialized={isCloudInitialized}
        hasSavedNotice={hasSavedNotice}
        hasUnsavedChanges={hasUnsavedChanges}
        config={config}
        updateHero={updateHero}
        updateAbout={updateAbout}
        updateSubscription={updateSubscription}
        updateCalculator={updateCalculator}
        updatePlans={updatePlans}
        updateTransformations={updateTransformations}
        deleteTransformation={deleteTransformation}
        updateChoices={updateChoices}
        updateContact={updateContact}
        updateFooter={updateFooter}
        updatePaymentInfo={updatePaymentInfo}
        saveAllChangesImmediately={saveAllChangesImmediately}
        retrySave={retrySave}
        flushPendingSave={flushPendingSave}
        resetToDefaults={resetToDefaults}
        exportConfigJSON={exportConfigJSON}
        importConfigJSON={importConfigJSON}
        customers={customers}
        customersLoading={customersLoading}
        customersError={customersError}
        updateCustomerStatus={updateCustomerStatus}
        deleteCustomer={deleteCustomer}
      />

      {/* PLAN CHECKOUT & INTAKE MODAL */}
      <PlanCheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        selectedPlanId={selectedPlanId}
        config={config}
        onSaveCustomer={addCustomer}
      />

      {/* LEGAL & SUPPORT MODAL */}
      <LegalModal
        isOpen={!!legalModalType}
        type={legalModalType}
        onClose={() => setLegalModalType(null)}
        data={config.footer}
      />
    </div>
  );
}
