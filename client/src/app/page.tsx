import React from 'react';
import dynamic from 'next/dynamic';
import '@/components/landing/landing.css';
import LandingHeader from '@/components/landing/LandingHeader';
import HeroSection from '@/components/landing/HeroSection';
import StoryRail from '@/components/landing/StoryRail';
import OAuthHashRedirect from '@/components/landing/OAuthHashRedirect';

// Below-the-fold sections are split cleanly into lazy client/interactive bundles
const StickyMobileCta = dynamic(() => import('@/components/landing/StickyMobileCta'));
const OneLineAddSection = dynamic(() => import('@/components/landing/OneLineAddSection'));
const AppPreviewSection = dynamic(() => import('@/components/landing/AppPreviewSection'));
const RealSpendSection = dynamic(() => import('@/components/landing/RealSpendSection'));
const SettleSection = dynamic(() => import('@/components/landing/SettleSection'));
const BudgetAndReportsSection = dynamic(
  () => import('@/components/landing/BudgetAndReportsSection'),
);
const SplitCalculatorSection = dynamic(
  () => import('@/components/landing/SplitCalculatorSection')
);
const SwitchingSection = dynamic(() => import('@/components/landing/SwitchingSection'));
const TrustSection = dynamic(() => import('@/components/landing/TrustSection'));
const FaqSection = dynamic(() => import('@/components/landing/FaqSection'));
const ClosingFooter = dynamic(() => import('@/components/landing/ClosingFooter'));

export default function LandingPage() {
  return (
    <div className="owino-landing min-h-screen">
      <OAuthHashRedirect />
      <LandingHeader />
      <main>
        <HeroSection />
        <StoryRail />
        <div className="owino-chapter-connector">
          <OneLineAddSection />
          <AppPreviewSection />
          <RealSpendSection />
          <SettleSection />
          <BudgetAndReportsSection />
        </div>
        <SplitCalculatorSection />
        <SwitchingSection />
        <TrustSection />
        <FaqSection />
      </main>
      <ClosingFooter />
      <StickyMobileCta />
    </div>
  );
}
