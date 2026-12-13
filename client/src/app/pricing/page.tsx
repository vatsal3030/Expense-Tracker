'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Scale,
  Server,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import MarketingLayout from '@/components/layout/MarketingLayout';

export default function PricingPage() {
  const plans = [
    {
      name: 'Personal & Groups',
      badge: 'Free Forever Core',
      price: '₹0',
      period: 'forever free',
      description:
        'Everything needed to track True Spend, split group expenses fairly, and settle directly via UPI.',
      cta: 'Get Started Free',
      ctaHref: '/auth/signup',
      highlighted: true,
      features: [
        'Unlimited groups & members',
        'Unlimited expense creation (zero daily caps)',
        'Greedy DAG debt simplification (cuts transfers by up to 70%)',
        'Dynamic UPI 2.0 settlement QR codes',
        '1-Click Splitwise CSV importer',
        'Itemized bill splitter & equal/exact/percentage/share splits',
        'True Spend, Daily Pulse & category budget alerts',
        'Zero ads & zero countdown timers',
      ],
    },
    {
      name: 'Self-Hosted / Open Source',
      badge: 'Full Infrastructure Control',
      price: 'MIT / Open',
      period: 'deploy on your stack',
      description:
        'Run the Next.js + Express microservices architecture on your own Docker, Kubernetes, or cloud PostgreSQL instance.',
      cta: 'View GitHub Repo',
      ctaHref: 'https://github.com/vatsal3030/Expense-Tracker',
      external: true,
      highlighted: false,
      features: [
        'Everything in Personal & Groups',
        '4 decoupled Express microservices + NGINX gateway',
        'Prisma ORM schema for PostgreSQL',
        'Redis L2 caching & Socket.IO real-time sync',
        'Kubernetes & Terraform deployment manifests included',
      ],
    },
  ];

  return (
    <MarketingLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: 'Owino FairShare Expense Splitter',
            description:
              'Free group expense splitting and debt minimization platform with dynamic UPI QR settlements.',
            brand: {
              '@type': 'Brand',
              name: 'Owino FairShare',
            },
            offers: {
              '@type': 'Offer',
              name: 'Personal & Groups',
              price: '0',
              priceCurrency: 'INR',
              availability: 'https://schema.org/InStock',
            },
          }),
        }}
      />

      <div className="space-y-8 sm:space-y-10 max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center space-y-3 pt-1">
          <div className="inline-flex items-center gap-2 rounded-md bg-[#10B981]/12 border border-[#10B981]/30 px-3 py-1 text-xs font-semibold text-[#34D399]">
            <Zap className="h-3.5 w-3.5" />
            <span>Free Core Architecture • Zero Artificial Limits</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F5F5F7]">
            Transparent Pricing.
            <br className="hidden sm:inline" />{' '}
            <span className="text-[#34D399]">Zero Paywalls on Fairness.</span>
          </h1>
          <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed max-w-2xl mx-auto">
            Core splitting, greedy debt minimization, UPI QR settlements, and CSV migration are free with zero ads and zero daily entry caps.
          </p>
        </div>

        {/* Plans */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-xl p-5 sm:p-7 flex flex-col justify-between border transition-colors ${
                plan.highlighted
                  ? 'bg-[#0D0D10] border-[#10B981]/40 shadow-[0_24px_60px_-14px_rgba(16,185,129,0.16)] relative'
                  : 'bg-[#0D0D10] border-white/[0.09] hover:border-white/[0.16]'
              }`}
            >
              {plan.highlighted && (
                <div className="absolute -top-3 left-6 rounded-full bg-[#10B981] text-[#04110B] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider">
                  Recommended
                </div>
              )}

              <div className="space-y-6">
                <div>
                  <span className="text-xs font-semibold text-[#34D399]">{plan.badge}</span>
                  <h2 className="text-2xl font-bold text-[#F5F5F7] mt-1">{plan.name}</h2>
                  <p className="text-xs sm:text-sm text-[#A1A1AA] mt-2 leading-relaxed">
                    {plan.description}
                  </p>
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="text-4xl sm:text-5xl font-extrabold text-[#F5F5F7] font-mono tabular-nums">
                    {plan.price}
                  </span>
                  <span className="text-xs text-[#8A8A94]">{plan.period}</span>
                </div>

                {plan.external ? (
                  <a
                    href={plan.ctaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.12] text-xs font-bold text-[#F5F5F7] transition-colors"
                  >
                    <Server className="h-4 w-4 text-[#818CF8]" />
                    <span>{plan.cta}</span>
                  </a>
                ) : (
                  <Link
                    href={plan.ctaHref}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] text-xs font-bold shadow-[0_0_20px_-4px_rgba(16,185,129,0.45)] transition-colors"
                  >
                    <span>{plan.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}

                <div className="space-y-3 pt-4 border-t border-white/[0.08]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                    Included Capabilities
                  </p>
                  <ul className="space-y-2.5 text-xs text-[#D4D4D8]">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Guarantees Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              icon: Scale,
              title: 'Zero-Sum Conservation',
              desc: 'Every group strictly enforces sum(netBalances) === 0.',
            },
            {
              icon: ShieldCheck,
              title: 'Non-Custodial',
              desc: 'Owino never holds or routes funds; UPI transfers go peer-to-peer.',
            },
            {
              icon: HelpCircle,
              title: 'Need Migration Help?',
              desc: 'Read our FAQ or import your Splitwise CSV in one step.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 space-y-2"
              >
                <Icon className="h-5 w-5 text-[#34D399]" />
                <h3 className="text-sm font-bold text-[#F5F5F7]">{item.title}</h3>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>

        {/* FAQ Teaser */}
        <div className="max-w-3xl mx-auto rounded-xl p-5 sm:p-6 bg-[#0D0D10] border border-white/[0.09] text-center space-y-3">
          <HelpCircle className="h-6 w-6 text-[#34D399] mx-auto" />
          <h3 className="text-base sm:text-lg font-bold text-[#F5F5F7]">
            Questions about capabilities or migrating from Splitwise?
          </h3>
          <p className="text-xs text-[#A1A1AA] max-w-xl mx-auto">
            Browse our FAQ or review the side-by-side comparison with Splitwise.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <Link
              href="/faq"
              className="inline-flex min-h-[40px] items-center px-4 rounded-lg text-xs font-bold bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.12] text-[#F5F5F7] transition-colors"
            >
              Read FAQs
            </Link>
            <Link
              href="/compare/splitwise"
              className="inline-flex min-h-[42px] items-center px-5 rounded-xl text-xs font-bold text-[#34D399] hover:underline"
            >
              Compare with Splitwise →
            </Link>
          </div>
        </div>
      </div>
    </MarketingLayout>
  );
}
