'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Button,
  IconButton,
  Tooltip,
  useTheme,
  alpha,
  Chip,
  Snackbar,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Close,
  ContentCopy,
  Download,
  CheckCircle,
  Share,
  WhatsApp,
} from '@mui/icons-material';
import QRCode from 'qrcode';

interface QrCodeModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  value: string;
  badgeText?: string;
  downloadFileName?: string;
}

export default function QrCodeModal({
  open,
  onClose,
  title,
  subtitle = 'Scan using any camera or FairShare app to connect instantly',
  value,
  badgeText = 'Instant QR Code',
  downloadFileName = 'fairshare_qr.png',
}: QrCodeModalProps) {
  const theme = useTheme();
  const isLight = theme.palette.mode === 'light';
  const [copied, setCopied] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [generating, setGenerating] = useState(true);

  // Generate high-resolution, client-side QR Code with zero network latency
  useEffect(() => {
    if (!open || !value) return;

    let isMounted = true;
    setGenerating(true);

    QRCode.toDataURL(value, {
      width: 520,
      margin: 1.5,
      color: {
        dark: '#0A0D14',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'H',
    })
      .then((url) => {
        if (isMounted) {
          setQrDataUrl(url);
          setGenerating(false);
        }
      })
      .catch((err) => {
        console.error('Failed to generate local QR code:', err);
        if (isMounted) setGenerating(false);
      });

    return () => {
      isMounted = false;
    };
  }, [open, value, isLight]);

  const handleCopy = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(value);
      setCopied(true);
      setToastMessage('Link copied to clipboard.');
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Connect on FairShare',
          text: `Connect with me on FairShare: ${value}`,
          url: value,
        });
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          handleCopy();
        }
      }
    } else {
      handleCopy();
    }
  };

  const handleWhatsAppShare = () => {
    const text = `Hey! Connect with me on FairShare so we can easily split bills and track shared expenses: ${value}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    try {
      const a = document.createElement('a');
      a.href = qrDataUrl;
      a.download = downloadFileName.endsWith('.png') ? downloadFileName : `${downloadFileName}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setToastMessage('QR Code downloaded successfully!');
    } catch (err) {
      console.error('Download failed:', err);
      setToastMessage('Failed to download QR image.');
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        sx={{ zIndex: 1500 }}
        slotProps={{
          backdrop: {
            sx: {
              bgcolor: 'rgba(0, 0, 0, 0.72)',
              backdropFilter: 'none !important',
              WebkitBackdropFilter: 'none !important',
              zIndex: 1500,
            },
          },
          paper: {
            sx: {
              borderRadius: { xs: 3, sm: 4 },
              maxWidth: { xs: 'calc(100% - 24px)', sm: 580 },
              width: { xs: 'calc(100% - 24px)', sm: '100%' },
              m: { xs: 1.5, sm: 'auto' },
              p: { xs: 1, sm: 2 },
              bgcolor: isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(16, 22, 34, 0.95)',
              backdropFilter: 'blur(24px) saturate(190%)',
              border: isLight ? '1px solid rgba(0, 0, 0, 0.08)' : '1px solid rgba(255, 255, 255, 0.12)',
              boxShadow: isLight
                ? '0 20px 40px -10px rgba(0, 0, 0, 0.08)'
                : '0 24px 50px -10px rgba(0, 0, 0, 0.6)',
              overflow: 'hidden',
              position: 'relative',
              zIndex: 1501,
            },
          },
        }}
      >
        <IconButton
          onClick={onClose}
          size="small"
          sx={{
            position: 'absolute',
            right: 12,
            top: 12,
            zIndex: 2,
            color: 'text.secondary',
            '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.06) },
          }}
        >
          <Close fontSize="small" />
        </IconButton>

        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 2, sm: 3 }, p: { xs: 1, sm: 1.5 }, alignItems: 'center' }}>
          {/* Left Column: Client-Side QR Code */}
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                p: 1.5,
                borderRadius: 3,
                bgcolor: '#FFFFFF',
                border: '1px solid rgba(0, 0, 0, 0.08)',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.25)',
                width: { xs: 220, sm: 200 },
                height: { xs: 220, sm: 200 },
              }}
            >
              {generating ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, py: 4 }}>
                  <CircularProgress size={28} sx={{ color: '#10B981' }} />
                  <Typography variant="caption" sx={{ color: '#475569' }}>Generating QR...</Typography>
                </Box>
              ) : qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="FairShare QR Code"
                  style={{
                    width: '100%',
                    height: '100%',
                    display: 'block',
                    borderRadius: 6,
                  }}
                />
              ) : (
                <Typography variant="caption" color="error">Failed to generate QR.</Typography>
              )}
            </Box>
          </Box>

          {/* Right Column: Title, Metadata, Link & CTAs */}
          <Box sx={{ flex: 1, minWidth: 0, textAlign: { xs: 'center', sm: 'left' }, width: '100%' }}>
            <Chip
              label={badgeText}
              size="small"
              sx={{
                fontWeight: 700,
                fontSize: '0.68rem',
                letterSpacing: '0.02em',
                mb: 1,
                bgcolor: isLight ? 'rgba(16, 185, 129, 0.12)' : 'rgba(52, 211, 153, 0.15)',
                color: isLight ? '#065F46' : '#34D399',
                border: `1px solid ${isLight ? 'rgba(16, 185, 129, 0.25)' : 'rgba(52, 211, 153, 0.3)'}`,
              }}
            />

            <Typography variant="h6" fontWeight={800} sx={{ letterSpacing: '-0.02em', color: 'text.primary', fontSize: { xs: '1.1rem', sm: '1.25rem' } }}>
              {title}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem', mt: 0.5, mb: 1.5 }}>
              {subtitle}
            </Typography>

            {/* Copyable Link Preview Bar */}
            <Box
              sx={{
                mb: 2,
                p: 0.85,
                px: 1.25,
                borderRadius: 2,
                bgcolor: isLight ? 'rgba(0, 0, 0, 0.03)' : 'rgba(255, 255, 255, 0.04)',
                border: `1px solid ${theme.palette.divider}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
              }}
            >
              <Typography
                variant="caption"
                fontWeight={600}
                sx={{
                  fontFamily: 'monospace',
                  fontSize: '0.72rem',
                  color: 'text.secondary',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  maxWidth: { xs: 200, sm: 220 },
                }}
              >
                {value}
              </Typography>
              <Tooltip title={copied ? 'Copied!' : 'Copy link'}>
                <IconButton
                  size="small"
                  onClick={handleCopy}
                  sx={{
                    color: copied ? '#10B981' : 'text.secondary',
                    bgcolor: copied ? 'rgba(16, 185, 129, 0.12)' : 'transparent',
                    p: 0.5,
                  }}
                >
                  {copied ? <CheckCircle sx={{ fontSize: 16 }} /> : <ContentCopy sx={{ fontSize: 16 }} />}
                </IconButton>
              </Tooltip>
            </Box>

            {/* Action Buttons */}
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button
                variant="contained"
                size="small"
                startIcon={<Share sx={{ fontSize: 16 }} />}
                onClick={handleNativeShare}
                sx={{
                  flex: 1,
                  borderRadius: 1.5,
                  fontWeight: 700,
                  color: '#FFFFFF',
                  bgcolor: '#10B981',
                  '&:hover': { bgcolor: '#059669' },
                  py: 0.85,
                  fontSize: '0.8rem',
                  textTransform: 'none',
                }}
              >
                Share
              </Button>
              <Button
                variant="outlined"
                size="small"
                onClick={handleWhatsAppShare}
                sx={{
                  borderRadius: 1.5,
                  color: '#25D366',
                  borderColor: 'rgba(37, 211, 102, 0.3)',
                  '&:hover': { bgcolor: 'rgba(37, 211, 102, 0.1)', borderColor: '#25D366' },
                  px: 1.5,
                }}
              >
                <WhatsApp fontSize="small" />
              </Button>
              <Button
                variant="outlined"
                size="small"
                startIcon={<Download sx={{ fontSize: 16 }} />}
                onClick={handleDownload}
                sx={{
                  borderRadius: 1.5,
                  textTransform: 'none',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: 'text.secondary',
                  borderColor: 'rgba(255, 255, 255, 0.15)',
                  '&:hover': { borderColor: '#10B981', color: '#10B981' },
                }}
              >
                Save
              </Button>
            </Box>
          </Box>
        </Box>
      </Dialog>

      <Snackbar
        open={Boolean(toastMessage)}
        autoHideDuration={3000}
        onClose={() => setToastMessage('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="success" sx={{ borderRadius: 3, fontWeight: 600 }}>
          {toastMessage}
        </Alert>
      </Snackbar>
    </>
  );
}
