'use client';

import React from 'react';
import UpiPaySheet from './UpiPaySheet';

export interface UpiPaymentModalProps {
  open: boolean;
  onClose: () => void;
  payeeName: string;
  payeeId?: string;
  payeeUpiId?: string;
  amount: number;
  groupName?: string;
  groupId?: string;
  currency?: string;
  settlementId?: string;
  onConfirmSettlement?: () => void | Promise<void>;
  onSettledSuccess?: () => void | Promise<void>;
  isLastDebt?: boolean;
}

export default function UpiPaymentModal({
  open,
  onClose,
  payeeName,
  payeeId,
  payeeUpiId,
  amount,
  groupName,
  groupId,
  currency = 'INR',
  settlementId,
  onConfirmSettlement,
  onSettledSuccess,
  isLastDebt,
}: UpiPaymentModalProps) {
  return (
    <UpiPaySheet
      open={open}
      onClose={onClose}
      payeeName={payeeName}
      payeeId={payeeId}
      payeeUpiId={payeeUpiId}
      amount={amount}
      groupName={groupName}
      groupId={groupId}
      currency={currency}
      settlementId={settlementId}
      onSettledSuccess={onSettledSuccess ?? onConfirmSettlement}
      isLastDebt={isLastDebt}
    />
  );
}
