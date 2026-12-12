'use client';

import React, { useState } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [copied, setCopied] = useState(false);

  // Root error boundary runs outside Next router providers, so use native browser navigation.
  const navigateHard = (destination: string) => {
    if (typeof window !== 'undefined') {
      window.location.assign(destination);
    }
  };

  const handleCopyDigest = () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard || !error?.digest) return;
    navigator.clipboard
      .writeText(error.digest)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  };

  return (
    <html lang="en" className="dark">
      <head>
        <title>Recovery Mode | Owino FairShare</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body
        style={{
          margin: 0,
          padding: '20px',
          backgroundColor: '#060608',
          color: '#F5F5F7',
          fontFamily:
            '"Plus Jakarta Sans", Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100dvh',
          boxSizing: 'border-box',
          backgroundImage:
            'radial-gradient(circle at 50% 15%, rgba(251, 113, 133, 0.08), transparent 45%), radial-gradient(circle at 50% 85%, rgba(16, 185, 129, 0.06), transparent 45%)',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '500px',
            padding: '32px 26px',
            borderRadius: '18px',
            backgroundColor: '#0D0D10',
            border: '1px solid rgba(255, 255, 255, 0.09)',
            boxShadow: '0 24px 64px -14px rgba(0, 0, 0, 0.88)',
            textAlign: 'center',
            boxSizing: 'border-box',
          }}
        >
          {/* Standalone Owino Mark (No Router / Provider dependency) */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '20px',
            }}
          >
            <svg width="32" height="32" viewBox="0 0 48 48" fill="none" aria-hidden="true">
              <rect
                x="3"
                y="3"
                width="42"
                height="42"
                rx="12"
                fill="#141418"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="1.5"
              />
              <path
                d="M14 24C14 18.4772 18.4772 14 24 14C29.5228 14 34 18.4772 34 24"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M34 24C34 29.5228 29.5228 34 24 34C18.4772 34 14 29.5228 14 24"
                stroke="rgba(255,255,255,0.3)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <line x1="18" y1="24" x2="30" y2="24" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <span style={{ fontSize: '18px', fontWeight: 800, letterSpacing: '-0.02em', color: '#F5F5F7' }}>
              Owino
            </span>
          </div>

          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '5px 12px',
                borderRadius: '9999px',
                backgroundColor: 'rgba(251, 113, 133, 0.12)',
                border: '1px solid rgba(251, 113, 133, 0.3)',
                color: '#FDA4AF',
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.03em',
                marginBottom: '16px',
              }}
            >
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '9999px',
                  backgroundColor: '#FB7185',
                  display: 'inline-block',
                }}
              />
              <span>500 • Recovery Mode</span>
            </div>
          </div>

          <h1
            style={{
              fontSize: '24px',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              margin: '0 0 10px',
              color: '#F5F5F7',
            }}
          >
            Application Shell Interrupted
          </h1>

          <p
            style={{
              fontSize: '13.5px',
              lineHeight: 1.6,
              color: '#A1A1AA',
              margin: '0 0 24px',
            }}
          >
            A root-level exception interrupted rendering. Your groups, shared expenses, and settlement ledgers remain intact.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                width: '100%',
                minHeight: '44px',
                padding: '11px 20px',
                borderRadius: '12px',
                backgroundColor: '#10B981',
                color: '#04110B',
                border: '1px solid #10B981',
                fontSize: '14px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Retry View
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <button
                type="button"
                onClick={() => navigateHard('/dashboard')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: '44px',
                  padding: '0 14px',
                  borderRadius: '12px',
                  backgroundColor: '#141418',
                  color: '#F5F5F7',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Return to Dashboard
              </button>
              <button
                type="button"
                onClick={() => navigateHard('/')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: '44px',
                  padding: '0 14px',
                  borderRadius: '12px',
                  backgroundColor: '#141418',
                  color: '#B4B4BC',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Go Home
              </button>
            </div>
          </div>

          {/* Quick Recovery Destinations */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '8px',
              paddingTop: '16px',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            {[
              { label: 'Spending', href: '/spending' },
              { label: 'Groups', href: '/groups' },
              { label: 'Settlements', href: '/settlements' },
            ].map((item) => (
              <button
                key={item.href}
                type="button"
                onClick={() => navigateHard(item.href)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: '40px',
                  borderRadius: '10px',
                  backgroundColor: '#141418',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  color: '#B4B4BC',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          {error?.digest && (
            <div
              style={{
                marginTop: '18px',
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: '#0A0A0D',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                fontSize: '11px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                color: '#8A8A94',
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Digest: {error.digest}
              </span>
              <button
                type="button"
                onClick={handleCopyDigest}
                style={{
                  padding: '4px 10px',
                  borderRadius: '6px',
                  backgroundColor: '#141418',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: copied ? '#34D399' : '#F5F5F7',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}
        </div>
      </body>
    </html>
  );
}
