'use client';

import React from 'react';
import { Box, Typography, Chip, useTheme } from '@mui/material';
import { CheckCircle, ArrowForward, AccountBalanceWallet } from '@mui/icons-material';
import CategoryIcon from '@/components/common/CategoryIcon';

export default function AuthPreviewCard() {
  const theme = useTheme();
  const isLight = theme.palette.mode === 'light';

  const sampleExpenses = [
    { title: 'Dinner with Friends', category: 'FOOD', amount: '₹1,200', role: 'You lent', positive: true },
    { title: 'Apartment Utilities', category: 'UTILITIES', amount: '₹450', role: 'You owe', positive: false },
    { title: 'Weekend Roadtrip', category: 'TRAVEL', amount: '₹600', role: 'You lent', positive: true },
  ];

  return (
    <Box
      sx={{
        width: '100%',
        maxWidth: 440,
        position: 'relative',
        zIndex: 1,
      }}
    >
      {/* Sample Tag */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5 }}>
        <Chip
          label="Sample Preview"
          size="small"
          sx={{
            height: 22,
            fontSize: '0.68rem',
            fontWeight: 700,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            bgcolor: isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)',
            color: 'text.secondary',
            border: `1px solid ${isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.12)'}`,
          }}
        />
      </Box>

      {/* Main Glass Preview Card */}
      <Box
        className="glass-secondary glass-specular-top"
        sx={{
          p: { xs: 2.5, sm: 3 },
          borderRadius: 3.5,
          boxShadow: isLight
            ? '0 16px 36px -8px rgba(15, 23, 42, 0.1)'
            : '0 24px 48px -12px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.05)',
        }}
      >
        {/* Metric Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2.5 }}>
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 650, textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.72rem' }}>
              Net Balance
            </Typography>
            <Typography
              variant="h4"
              fontWeight={800}
              sx={{
                fontVariantNumeric: 'tabular-nums',
                color: isLight ? '#059669' : '#34D399',
                mt: 0.25,
                fontSize: { xs: '1.65rem', sm: '1.9rem' },
                letterSpacing: '-0.02em',
              }}
            >
              +₹4,250
            </Typography>
          </Box>
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: 2.25,
              bgcolor: isLight ? 'rgba(5, 150, 105, 0.10)' : 'rgba(16, 185, 129, 0.15)',
              color: isLight ? '#059669' : '#34D399',
              border: `1px solid ${isLight ? 'rgba(5, 150, 105, 0.2)' : 'rgba(16, 185, 129, 0.3)'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AccountBalanceWallet sx={{ fontSize: 20 }} />
          </Box>
        </Box>

        {/* Status Pill */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
          <Chip
            size="small"
            label="You are owed"
            sx={{
              height: 22,
              fontSize: '0.72rem',
              fontWeight: 700,
              bgcolor: isLight ? 'rgba(5, 150, 105, 0.12)' : 'rgba(16, 185, 129, 0.18)',
              color: isLight ? '#059669' : '#34D399',
              border: `1px solid ${isLight ? 'rgba(5, 150, 105, 0.25)' : 'rgba(16, 185, 129, 0.35)'}`,
            }}
          />
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
            Across 3 active groups
          </Typography>
        </Box>

        {/* Sample List Rows */}
        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', mb: 1, fontSize: '0.68rem' }}>
          Recent Activity
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {sampleExpenses.map((exp, idx) => (
            <Box
              key={idx}
              className="glass-tertiary"
              sx={{
                p: 1.25,
                borderRadius: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                border: `1px solid ${isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.07)'}`,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                <Box
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: 1.5,
                    bgcolor: isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.06)',
                    color: isLight ? '#059669' : '#34D399',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <CategoryIcon category={exp.category} size={16} />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap variant="body2" fontWeight={650} sx={{ fontSize: '0.82rem', color: 'text.primary' }}>
                    {exp.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                    {exp.role}
                  </Typography>
                </Box>
              </Box>

              <Typography
                variant="body2"
                fontWeight={750}
                sx={{
                  fontVariantNumeric: 'tabular-nums',
                  fontSize: '0.84rem',
                  color: exp.positive ? (isLight ? '#059669' : '#34D399') : (isLight ? '#DC2626' : '#F87171'),
                }}
              >
                {exp.positive ? `+${exp.amount}` : `−${exp.amount}`}
              </Typography>
            </Box>
          ))}
        </Box>

        {/* Feature Highlights Footer */}
        <Box sx={{ mt: 3, pt: 2, borderTop: `1px solid ${isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)'}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
            Instant UPI QR Settlements
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: isLight ? '#059669' : '#34D399' }}>
            <CheckCircle sx={{ fontSize: 14 }} />
            <Typography variant="caption" fontWeight={700} sx={{ fontSize: '0.72rem' }}>
              Zero Math Errors
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

