import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { QueryProvider } from '@/providers/QueryProvider';
import { AuthProvider } from '@/providers/AuthProvider';
import { SocketProvider } from '@/providers/SocketProvider';
import { OnboardingProvider } from '@/providers/OnboardingProvider';
import GuidedTourOverlay from '@/components/onboarding/GuidedTourOverlay';
import CookieConsentBanner from '@/components/common/CookieConsentBanner';
import PersistentAppShell from '@/components/layout/PersistentAppShell';
import { MobileMotionProvider } from '@/providers/MobileMotionProvider';
import { Toaster } from 'sonner';

const APP_BASE_URL =
  process.env.NEXT_PUBLIC_APP_URL || 'https://owino-app.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(APP_BASE_URL),
  title: {
    default: 'Owino FairShare | Smart Expense Splitting & Debt Minimization',
    template: '%s | Owino FairShare',
  },
  description:
    'Track shared group expenses, see what you actually spent, simplify who owes whom, and settle directly via UPI. Free to use with Splitwise CSV import.',
  keywords: [
    'split expenses free',
    'splitwise alternative',
    'free splitwise alternative',
    'debt minimization algorithm',
    'greedy graph expense splitting',
    'upi expense tracker',
    'roommate expense splitter',
    'trip bill splitter',
    'itemized bill splitter',
    'fairshare',
    'owino',
  ],
  authors: [{ name: 'Vatsal Vadgama', url: 'https://github.com/vatsal3030' }],
  creator: 'Owino FairShare Technologies',
  publisher: 'Owino FairShare Technologies',
  applicationName: 'Owino FairShare',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/icons/icon-192x192.png',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: APP_BASE_URL,
    title: 'Owino FairShare — Smart Group Expense Splitting with Debt Minimization',
    description:
      'Add shared expenses, see your real personal spend, simplify group balances, and settle directly via UPI. Import groups from Splitwise CSV.',
    siteName: 'Owino FairShare',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Owino FairShare — Smart Group Expense Splitting',
    description:
      'Track shared expenses, see your real spend, and settle directly via UPI.',
  },
  alternates: {
    canonical: APP_BASE_URL,
  },
};

const bricolage = localFont({
  src: '../../node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2',
  weight: '200 800',
  variable: '--font-bricolage',
  display: 'swap',
});

const figtree = localFont({
  src: '../../node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2',
  weight: '300 900',
  variable: '--font-figtree',
  display: 'swap',
});

const jetbrainsMono = localFont({
  src: '../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2',
  weight: '100 800',
  variable: '--font-jetbrains',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#060A08',
  colorScheme: 'dark',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`dark ${bricolage.variable} ${figtree.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'Organization',
                  '@id': `${APP_BASE_URL}/#organization`,
                  name: 'Owino FairShare Inc.',
                  alternateName: ['FairShare', 'Owino Expense Tracker'],
                  url: APP_BASE_URL,
                  logo: `${APP_BASE_URL}/icon.svg`,
                  foundingDate: '2026',
                  founder: {
                    '@type': 'Person',
                    name: 'Vatsal Vadgama',
                    jobTitle: 'Lead Financial Systems Architect & Founder',
                    url: 'https://github.com/vatsal3030',
                  },
                  address: {
                    '@type': 'PostalAddress',
                    streetAddress: 'FinTech Innovation Hub, 4th Block Koramangala',
                    addressLocality: 'Bengaluru',
                    addressRegion: 'Karnataka',
                    postalCode: '560034',
                    addressCountry: 'IN',
                  },
                  contactPoint: {
                    '@type': 'ContactPoint',
                    email: 'support@fairshare.io',
                    contactType: 'Customer Support',
                    availableLanguage: ['English', 'Hindi'],
                  },
                  sameAs: [
                    'https://github.com/vatsal3030/Expense-Tracker',
                    'https://twitter.com/fairshare_app',
                  ],
                },
                {
                  '@type': 'SoftwareApplication',
                  '@id': `${APP_BASE_URL}/#application`,
                  name: 'Owino FairShare',
                  applicationCategory: 'FinanceApplication',
                  operatingSystem: 'All modern web browsers, Android, iOS (PWA)',
                  url: APP_BASE_URL,
                  offers: {
                    '@type': 'Offer',
                    price: '0',
                    priceCurrency: 'INR',
                  },
                  featureList: [
                    'Simplified group balance settlement',
                    'Direct UPI QR payment links',
                    'Splitwise CSV group import',
                    'Multi-party shared expense ledger',
                    'Itemized restaurant bill splitter',
                    'Personal True Spend breakdown',
                  ],
                },
              ],
            }),
          }}
        />
      </head>
      <body>
        <QueryProvider>
          <ThemeProvider>
            <AuthProvider>
              <SocketProvider>
                <OnboardingProvider>
                  <MobileMotionProvider>
                    <PersistentAppShell>{children}</PersistentAppShell>
                    <GuidedTourOverlay />
                    <CookieConsentBanner />
                    <Toaster
                      position="top-right"
                      theme="dark"
                      toastOptions={{
                        style: {
                          background: 'rgba(16, 16, 20, 0.96)',
                          border: '1px solid rgba(255, 255, 255, 0.14)',
                          color: '#F5F5F7',
                          borderRadius: '10px',
                          fontSize: '0.8125rem',
                          boxShadow: '0 12px 32px -4px rgba(0, 0, 0, 0.78)',
                          backdropFilter: 'blur(20px)',
                        },
                      }}
                    />
                  </MobileMotionProvider>
                </OnboardingProvider>
              </SocketProvider>
            </AuthProvider>
          </ThemeProvider>
        </QueryProvider>
        <div id="overlay-root"></div>
      </body>
    </html>
  );
}
