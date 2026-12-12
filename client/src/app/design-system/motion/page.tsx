'use client';

import React, { useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import ActionButton from '@/components/feedback/ActionButton';
import ResultSheet from '@/components/feedback/ResultSheet';
import { ResultStatus } from '@/components/feedback/ResultMark';
import CountUp from '@/components/feedback/CountUp';
import Confetti from '@/components/feedback/Confetti';
import SwipeRow from '@/components/feedback/SwipeRow';
import Sheet from '@/components/ui/Sheet';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import { Button } from '@mui/material';

export default function MotionDesignSystemPage() {
  const [resultOpen, setResultOpen] = useState(false);
  const [resultStatus, setResultStatus] = useState<ResultStatus>('success');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [countValue, setCountValue] = useState(2700);
  const [showConfetti, setShowConfetti] = useState(false);

  if (process.env.NODE_ENV === 'production') {
    return (
      <AppLayout>
        <div className="p-8 text-center text-[#8A8A94]">
          Not available in production.
        </div>
      </AppLayout>
    );
  }

  const openResult = (status: ResultStatus) => {
    setResultStatus(status);
    setResultOpen(true);
    haptic(status === 'success' ? 'success' : status === 'error' ? 'error' : 'light');
  };

  const handleSimulateAsync = async (): Promise<boolean> => {
    await new Promise((r) => setTimeout(r, 800));
    return true;
  };

  const handleSimulateFail = async (): Promise<boolean> => {
    await new Promise((r) => setTimeout(r, 800));
    return false;
  };

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto py-6 px-4 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Motion & Feedback Sandbox</h1>
          <p className="text-xs text-slate-400">
            Interactive preview of all M0-M6 mobile animations, result screens, haptics, and sheets.
          </p>
        </div>

        {/* 1. Result Screens Trigger Grid */}
        <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/8 space-y-3">
          <h2 className="text-sm font-bold text-slate-200">Result Screens (6A Payment States)</h2>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="contained"
              onClick={() => openResult('success')}
              sx={{ bgcolor: '#FFFFFF', color: '#050505', textTransform: 'none', fontWeight: 700, borderRadius: 9999, '&:hover': { bgcolor: '#F0F0F0' } }}
            >
              Success (Ring + Check)
            </Button>
            <Button
              variant="contained"
              onClick={() => openResult('error')}
              sx={{ bgcolor: '#EF4444', textTransform: 'none', fontWeight: 700 }}
            >
              Failed (Rose + Cross)
            </Button>
            <Button
              variant="contained"
              onClick={() => openResult('pending')}
              sx={{ bgcolor: '#64748B', textTransform: 'none', fontWeight: 700 }}
            >
              Pending (Clock)
            </Button>
            <Button
              variant="outlined"
              onClick={() => openResult('cancelled')}
              sx={{ borderColor: '#64748B', color: '#94A3B8', textTransform: 'none' }}
            >
              Cancelled
            </Button>
            <Button
              variant="outlined"
              onClick={() => openResult('network')}
              sx={{ borderColor: '#EF4444', color: '#F87171', textTransform: 'none' }}
            >
              Network Error
            </Button>
          </div>
        </div>

        {/* 2. ActionButton States */}
        <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/8 space-y-3">
          <h2 className="text-sm font-bold text-slate-200">ActionButton (State Machine)</h2>
          <div className="flex flex-wrap items-center gap-3">
            <ActionButton
              onAction={handleSimulateAsync}
              successLabel="Saved ✓"
              errorLabel="Failed"
              sx={{ bgcolor: '#FFFFFF', color: '#050505', borderRadius: 9999, fontWeight: 700, '&:hover': { bgcolor: '#F0F0F0' } }}
            >
              Save (Succeeds)
            </ActionButton>
            <ActionButton
              onAction={handleSimulateFail}
              successLabel="Saved"
              errorLabel="Failed (Shake)"
              sx={{ bgcolor: '#334155', color: '#FFF' }}
            >
              Save (Fails)
            </ActionButton>
          </div>
        </div>

        {/* 3. Toast with Undo */}
        <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/8 space-y-3">
          <h2 className="text-sm font-bold text-slate-200">Toast Notifications</h2>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outlined"
              onClick={() =>
                showToast({
                  message: 'Added ₹1,250 • Dinner with friends',
                  severity: 'success',
                  onUndo: () => showToast({ message: 'Undone', severity: 'info' }),
                })
              }
              sx={{ textTransform: 'none' }}
            >
              Success Toast with Undo
            </Button>
            <Button
              variant="outlined"
              onClick={() =>
                showToast({
                  message: 'Connection timed out. Retrying…',
                  severity: 'error',
                })
              }
              sx={{ textTransform: 'none', color: '#F87171', borderColor: 'rgba(239,68,68,0.4)' }}
            >
              Error Toast
            </Button>
          </div>
        </div>

        {/* 4. CountUp & Confetti */}
        <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/8 space-y-3">
          <h2 className="text-sm font-bold text-slate-200 font-heading">Count-Up Metric &amp; Confetti</h2>
          <div className="flex items-center gap-4">
            <div className="text-3xl font-extrabold text-white tabular-nums tracking-tight font-heading">
              <CountUp value={countValue} />
            </div>
            <Button
              size="small"
              variant="outlined"
              onClick={() => {
                setCountValue((prev) => prev + 1250);
                haptic('light');
              }}
              sx={{ textTransform: 'none', borderRadius: 9999, borderColor: 'rgba(255,255,255,0.2)', color: '#FFF' }}
            >
              +₹1,250
            </Button>
            <Button
              size="small"
              variant="contained"
              onClick={() => {
                setShowConfetti(true);
                setTimeout(() => setShowConfetti(false), 1200);
              }}
              sx={{ textTransform: 'none', bgcolor: '#FFFFFF', color: '#050505', borderRadius: 9999, fontWeight: 700, '&:hover': { bgcolor: '#F0F0F0' } }}
            >
              Trigger Confetti
            </Button>
          </div>
        </div>

        {/* 5. SwipeRow Component */}
        <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/8 space-y-3">
          <h2 className="text-sm font-bold text-slate-200 font-heading">Swipeable List Row (Pan left/right)</h2>
          <SwipeRow
            onEdit={() => showToast({ message: 'Editing expense…', severity: 'info' })}
            onDelete={() => showToast({ message: 'Expense deleted', severity: 'warning', onUndo: () => {} })}
          >
            <div className="p-3.5 flex items-center justify-between border border-white/8 rounded-xl">
              <div>
                <span className="text-sm font-bold text-white block">Dinner at Toit</span>
                <span className="text-xs text-slate-400">Paid by You • 4 shares</span>
              </div>
              <span className="text-sm font-bold tabular-nums text-[#7DDFB0]">+₹1,650</span>
            </div>
          </SwipeRow>
        </div>

        {/* 6. Bottom Sheet Primitive */}
        <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/8 space-y-3">
          <h2 className="text-sm font-bold text-slate-200 font-heading">Bottom Sheet Primitive</h2>
          <Button
            variant="contained"
            onClick={() => setSheetOpen(true)}
            sx={{ bgcolor: '#FFFFFF', color: '#050505', borderRadius: 9999, fontWeight: 700, textTransform: 'none', '&:hover': { bgcolor: '#F0F0F0' } }}
          >
            Open Bottom Sheet
          </Button>
        </div>
      </div>

      {/* ResultSheet Preview */}
      <ResultSheet
        open={resultOpen}
        onClose={() => setResultOpen(false)}
        status={resultStatus}
        title={
          resultStatus === 'success'
            ? 'Payment sent'
            : resultStatus === 'error'
            ? "Payment didn't go through"
            : resultStatus === 'pending'
            ? 'Waiting for confirmation'
            : 'Payment cancelled'
        }
        subtitle="Sample receipt transaction breakdown"
        amount={2700}
        payeeName="Sumee T."
        triggerConfetti={resultStatus === 'success'}
        receiptRows={[
          { label: 'Date', value: '14 Nov 2026, 11:59 pm' },
          { label: 'Method', value: 'Instant UPI' },
          { label: 'Group', value: 'the bhikharis' },
          { label: 'Status', value: resultStatus === 'success' ? 'Confirmed' : 'Pending' },
        ]}
        primaryAction={{
          label: resultStatus === 'success' ? 'Done' : 'Try Again',
          onClick: () => setResultOpen(false),
        }}
      />

      {/* Bottom Sheet Sample */}
      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Sample Bottom Sheet"
        subtitle="Draggable with snap points and swipe dismiss"
      >
        <div className="space-y-3 py-2 text-sm text-slate-300">
          <p>
            This is the reusable bottom sheet primitive. On mobile devices, it replaces modals and popovers.
          </p>
          <p>
            Supports drag handle gestures, velocity dismiss, and hardware back button navigation.
          </p>
          <Button
            fullWidth
            variant="contained"
            onClick={() => setSheetOpen(false)}
            sx={{ bgcolor: '#FFFFFF', color: '#050505', borderRadius: 9999, fontWeight: 700, textTransform: 'none', mt: 2, '&:hover': { bgcolor: '#F0F0F0' } }}
          >
            Close Sheet
          </Button>
        </div>
      </Sheet>

      {showConfetti && <Confetti trigger={showConfetti} />}
    </AppLayout>
  );
}

