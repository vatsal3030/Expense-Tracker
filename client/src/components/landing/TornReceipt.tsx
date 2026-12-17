import React from 'react';

interface TornReceiptProps {
  children: React.ReactNode;
  className?: string;
  compact?: boolean;
}

export default function TornReceipt({
  children,
  className = '',
  compact = false,
}: TornReceiptProps) {
  return (
    <div className={`owino-receipt-shadow ${className}`}>
      <div className="owino-torn-top" aria-hidden="true" />
      <div
        className={`bg-[#F3F7F2] text-[#171A1C] ${
          compact ? 'px-2.5 py-2 sm:px-3.5 sm:py-2.5' : 'px-3.5 py-3 sm:px-4 sm:py-3.5'
        }`}
      >
        {children}
      </div>
      <div className="owino-torn-bottom" aria-hidden="true" />
    </div>
  );
}
