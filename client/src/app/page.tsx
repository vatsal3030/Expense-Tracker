'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import QrCodeModal from '@/components/common/QrCodeModal';
import { useAuth } from '@/providers/AuthProvider';
import { supabase } from '@/lib/supabase';
import HeroSection from '@/components/landing/HeroSection';
import TrueSpendFlowDemo from '@/components/landing/TrueSpendFlowDemo';
import InteractiveSplitPreview, {
  type SimulatedHeroUser,
} from '@/components/landing/InteractiveSplitPreview';
import CapabilitiesSection from '@/components/landing/CapabilitiesSection';
import ComparisonSection from '@/components/landing/ComparisonSection';
import ClosingCtaSection from '@/components/landing/ClosingCtaSection';
import { useState } from 'react';

export default function LandingPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [qrModal, setQrModal] = useState<{
    open: boolean;
    title: string;
    subtitle: string;
    value: string;
    badgeText: string;
  }>({
    open: false,
    title: '',
    subtitle: '',
    value: '',
    badgeText: '',
  });

  // Intercept Supabase OAuth, verification, or recovery fragments landing on /#
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (window.location.hostname === '16.192.15.202') {
      window.location.replace(
        `https://16.192.15.202.sslip.io${window.location.pathname}${window.location.search}${window.location.hash}`
      );
      return;
    }

    const hash = window.location.hash;
    const hadAuthHash =
      hash &&
      (hash.includes('access_token') || hash.includes('refresh_token') || hash.includes('type='));

    if (!hadAuthHash) return;

    if (hash.includes('type=recovery')) {
      router.replace('/auth/reset-password');
      return;
    }

    const checkAndRedirect = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session) {
        router.replace('/dashboard');
      }
    };
    checkAndRedirect();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        session &&
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION')
      ) {
        router.replace('/dashboard');
      }
    });

    return () => subscription.unsubscribe();
  }, [router]);

  const handleOpenSimulatedUpiQr = (simUser: SimulatedHeroUser, amount: number) => {
    const upiUri = `upi://pay?pa=${encodeURIComponent(simUser.upiId)}&pn=${encodeURIComponent(
      simUser.name
    )}&am=${amount}&cu=INR&tn=Owino%20FairShare%20Settlement`;

    setQrModal({
      open: true,
      title: `Instant UPI Pay: ${simUser.name}`,
      subtitle: `Scan with Google Pay, PhonePe, Paytm, or any UPI app to settle ₹${amount.toLocaleString('en-IN')} directly.`,
      value: upiUri,
      badgeText: 'Zero Fee UPI 2.0 Settlement',
    });
  };

  return (
    <div className="relative min-h-screen bg-[#060608] text-[#F5F5F7] overflow-x-clip">
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-36 left-1/2 -translate-x-1/2 h-[360px] w-[620px] rounded-full bg-[#10B981]/[0.06] blur-[130px]" />
      </div>

      <div className="relative z-10">
        <HeroSection isAuthenticated={Boolean(user)} />
        <TrueSpendFlowDemo />
        <InteractiveSplitPreview onOpenUpiQr={handleOpenSimulatedUpiQr} />
        <CapabilitiesSection />
        <ComparisonSection />
        <ClosingCtaSection isAuthenticated={Boolean(user)} />
      </div>

      <QrCodeModal
        open={qrModal.open}
        onClose={() => setQrModal((prev) => ({ ...prev, open: false }))}
        title={qrModal.title}
        subtitle={qrModal.subtitle}
        value={qrModal.value}
        badgeText={qrModal.badgeText}
        downloadFileName="owino-demo-qr"
      />
    </div>
  );
}
