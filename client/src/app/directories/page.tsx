'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Calendar,
  Code2,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import MarketingLayout from '@/components/layout/MarketingLayout';

const REFERENCES = [
  {
    name: 'GitHub Open-Source Repository',
    category: 'Source Code & Architecture',
    badge: 'Active Codebase',
    description:
      'Inspect the Next.js 16 frontend, Express + Prisma microservices, NGINX gateway config, and CI/CD workflows directly on GitHub.',
    href: 'https://github.com/vatsal3030/Expense-Tracker',
    external: true,
    cta: 'View Repository',
  },
  {
    name: 'Algorithmic Debt Minimization Notes',
    category: 'Technical Documentation',
    badge: 'O(N log N) DAG',
    description:
      'Formal problem formulation, zero-sum conservation proof, and complexity notes for the greedy balance-matching engine.',
    href: '/research',
    external: false,
    cta: 'Read Whitepaper',
  },
  {
    name: 'DPDP Act 2023 Privacy Policy',
    category: 'Compliance & Governance',
    badge: 'v2.4 Policy',
    description:
      'Data minimization rules, non-commercial data mandate, sub-processor transparency, and Data Principal rights.',
    href: '/privacy',
    external: false,
    cta: 'View Privacy Policy',
  },
  {
    name: 'Terms of Service & Non-Custodial Notice',
    category: 'Legal & Statutory',
    badge: 'Non-Custodial',
    description:
      'Clear non-custodial disclosure confirming Owino never holds funds and all UPI payments occur directly peer-to-peer.',
    href: '/terms',
    external: false,
    cta: 'View Terms',
  },
];

export default function DirectoriesPage() {
  return (
    <MarketingLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'Owino FairShare Technologies Pvt. Ltd.',
            alternateName: 'Owino',
            url: process.env.NEXT_PUBLIC_APP_URL || 'https://owino-app.vercel.app',
            logo: `${process.env.NEXT_PUBLIC_APP_URL || 'https://owino-app.vercel.app'}/icon.svg`,
            foundingDate: '2026',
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
              email: 'support@owino.app',
              contactType: 'Customer Support',
            },
          }),
        }}
      />

      <div className="space-y-12 max-w-4xl mx-auto">
        <div className="text-center space-y-4 pt-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#10B981]/12 border border-[#10B981]/30 px-3.5 py-1 text-xs font-semibold text-[#34D399]">
            <Building2 className="h-3.5 w-3.5" />
            <span>Canonical Entity &amp; Technical References</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F5F5F7]">
            Entity Profile &amp; Citations.
            <br />
            <span className="text-[#A1A1AA]">Transparent Project Records.</span>
          </h1>

          <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed max-w-2xl mx-auto">
            Canonical organization details, open-source repository links, and legal documentation for Owino (FairShare).
          </p>
        </div>

        {/* Canonical Business Card */}
        <div className="rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A94]">
                Canonical Entity Profile
              </span>
              <h2 className="text-xl font-bold text-[#F5F5F7] mt-1">
                Owino Technologies Private Limited
              </h2>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/12 border border-[#10B981]/30 px-3 py-1 text-xs font-bold text-[#34D399] w-fit">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Non-Custodial SaaS</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 text-xs">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[#F5F5F7] font-semibold">
                <MapPin className="h-4 w-4 text-[#34D399]" />
                <span>Location</span>
              </div>
              <p className="leading-relaxed text-[#A1A1AA]">
                FinTech Innovation Hub, 4th Block Koramangala, Bengaluru, KA 560034, India
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[#F5F5F7] font-semibold">
                <Mail className="h-4 w-4 text-[#34D399]" />
                <span>Support Contact</span>
              </div>
              <p>
                <a href="mailto:support@owino.app" className="text-[#34D399] hover:underline">
                  support@owino.app
                </a>
              </p>
              <p className="text-[#8A8A94]">Grievance &amp; Privacy Inquiries</p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[#F5F5F7] font-semibold">
                <Calendar className="h-4 w-4 text-[#34D399]" />
                <span>Jurisdiction &amp; Alignment</span>
              </div>
              <p className="text-[#A1A1AA]">Active Year: 2026</p>
              <p className="text-[#A1A1AA]">India (DPDP Act, 2023 Aligned)</p>
            </div>
          </div>
        </div>

        {/* Technical & Compliance Index */}
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-[#F5F5F7]">Verifiable Project Links</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {REFERENCES.map((item) => (
              <div
                key={item.name}
                className="rounded-2xl bg-[#0D0D10] border border-white/[0.09] hover:border-white/[0.16] p-5 space-y-3 flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#8A8A94]">{item.category}</span>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#141418] text-[#34D399] border border-white/[0.09]">
                      {item.badge}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-[#F5F5F7] mt-2">{item.name}</h4>
                  <p className="text-xs text-[#A1A1AA] mt-1.5 leading-relaxed">{item.description}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-white/[0.08] text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8A8A94]">
                    {item.external ? (
                      <Code2 className="h-3.5 w-3.5 text-[#818CF8]" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 text-[#10B981]" />
                    )}
                    <span>{item.external ? 'External Source' : 'Internal Document'}</span>
                  </span>
                  {item.external ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#34D399] hover:underline font-semibold"
                    >
                      <span>{item.cta}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <Link
                      href={item.href}
                      className="inline-flex items-center gap-1 text-[#34D399] hover:underline font-semibold"
                    >
                      <span>{item.cta}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center pt-2">
          <Link
            href="/auth/signup"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-7 text-sm font-bold shadow-[0_0_24px_-4px_rgba(16,185,129,0.45)] transition-colors"
          >
            <span>Create Your Free Owino Account</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </MarketingLayout>
  );
}
