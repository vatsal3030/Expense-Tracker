'use client';

import React from 'react';
import DocumentLayout from '@/components/docs/DocumentLayout';
import { DocumentSection, DocumentCallout } from '@/components/docs/DocumentSection';
import Link from 'next/link';

const TERMS_TOC = [
  { id: 'acceptance', title: '1. Introduction & Acceptance of Terms' },
  { id: 'eligibility-accounts', title: '2. Eligibility & Account Security' },
  { id: 'service-scope', title: '3. Description of Platform & Services' },
  { id: 'non-custodial', title: '4. Non-Custodial Financial Disclaimer' },
  { id: 'greedy-dag', title: '5. Debt Graph Minimization & Ledger Invariants' },
  { id: 'upi-payments', title: '6. UPI Deep-Links & Third-Party Payment Apps' },
  { id: 'user-conduct', title: '7. User Conduct & Acceptable Use Policy' },
  { id: 'audit-trails', title: '8. User Content & Audit Accountability' },
  { id: 'ip-rights', title: '9. Intellectual Property Ownership' },
  { id: 'availability', title: '10. Service Availability & Maintenance' },
  { id: 'liability', title: '11. Limitation of Liability & Disclaimers' },
  { id: 'suspension', title: '12. Account Suspension & Termination' },
  { id: 'governing-law', title: '13. Governing Law & Dispute Resolution' },
  { id: 'contact', title: '14. Legal Notices & Communications' },
];

export default function TermsOfServicePage() {
  return (
    <DocumentLayout
      title="Terms of Service & User Agreement"
      description="The official legal agreement governing your access to and use of Owino (FairShare), our debt simplification ledger, and shared expense management platform."
      documentCategory="Legal & Terms of Service"
      effectiveDate="October 28, 2026"
      lastUpdated="November 12, 2026"
      version="2.4"
      toc={TERMS_TOC}
      activeDocument="terms"
    >
      {/* 1. Introduction & Acceptance of Terms */}
      <DocumentSection id="acceptance" title="1. Introduction & Acceptance of Terms">
        <p>
          These Terms of Service (&ldquo;Terms&rdquo;) constitute a legally binding agreement between you (&ldquo;User&rdquo;, &ldquo;you&rdquo;) and Owino FairShare Technologies Private Limited (&ldquo;FairShare&rdquo;, &ldquo;we&rdquo;, &ldquo;our&rdquo;), governing your access to and utilization of our expense tracking website, mobile web applications, and related APIs.
        </p>
        <p>
          By creating an account, authenticating via email or third-party providers, or using any feature of the platform, you acknowledge that you have read, understood, and agreed to be bound by these Terms and our <Link href="/privacy" className="text-[#34D399] underline underline-offset-4 hover:text-[#10B981] print:text-[#065F46]">Privacy Policy</Link>. If you do not agree with any provision of these Terms, you must cease all access and use of Owino immediately.
        </p>
      </DocumentSection>

      {/* 2. Eligibility & Account Security */}
      <DocumentSection id="eligibility-accounts" title="2. Eligibility & Account Security">
        <p>
          To be eligible to create an account on FairShare, you represent and warrant that:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>You are at least eighteen (18) years of age and legally competent to enter into a binding contract under the <em>Indian Contract Act, 1872</em>.</li>
          <li>All information supplied during signup and profile management is truthful, accurate, and current.</li>
          <li>You are solely responsible for maintaining the confidentiality of your authentication credentials, session tokens, and any actions performed under your account.</li>
          <li>You will notify us immediately at <a href="mailto:support@owino.app" className="text-[#34D399] underline underline-offset-4 hover:text-[#10B981] print:text-[#065F46]">support@owino.app</a> if you detect any unauthorized access or security breach involving your account.</li>
        </ul>
      </DocumentSection>

      {/* 3. Description of Platform & Services */}
      <DocumentSection id="service-scope" title="3. Description of Platform & Services">
        <p>
          FairShare is a collaborative digital ledger designed to organize, split, and account for shared group expenses incurred by roommates, travel groups, couples, and project teams. Key functional capabilities include:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>Multi-user group expense recording and split allocation (Equal, Exact, Percentage, and Custom Shares).</li>
          <li>Bilateral friend expense tracking and personal spending analytics.</li>
          <li>Greedy minimum-cash-flow graph debt minimization algorithms.</li>
          <li>Bharat UPI 2.0 dynamic payment QR code generation.</li>
          <li>Historical data migration tools from Splitwise CSV export files.</li>
        </ul>
      </DocumentSection>

      {/* 4. Non-Custodial Financial Disclaimer */}
      <DocumentSection id="non-custodial" title="4. Non-Custodial Financial Disclaimer">
        <DocumentCallout type="warning" title="Important Financial & Regulatory Notice">
          <p className="font-semibold text-[#F5F5F7] print:text-[#111827] mb-1.5">
            FairShare is NOT a bank, payment aggregator, prepaid wallet, escrow service, or financial institution.
          </p>
          <p className="text-[#D4D4D8] print:text-[#1F2937]">
            We do not receive, hold, transmit, manage, or custody any fiat currency, escrow deposits, or customer funds. FairShare functions exclusively as an informational calculation ledger and mathematical optimization engine. All financial settlements occur directly between participants using external payment instruments (such as UPI apps, bank transfers, or cash).
          </p>
        </DocumentCallout>
      </DocumentSection>

      {/* 5. Debt Graph Minimization & Ledger Invariants */}
      <DocumentSection id="greedy-dag" title="5. Debt Graph Minimization & Ledger Invariants">
        <p>
          Our debt simplification engine models mutual group obligations as a Directed Acyclic Graph (DAG) and executes a greedy matching heuristic to reduce total cross-member transaction volume by up to 70%:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Mathematical Invariant:</strong> The debt minimization algorithm strictly conserves the net financial balance of every participant across every group: <code>sum(netBalances) === 0</code>.
          </li>
          <li>
            <strong>Dispute Resolution:</strong> If participants disagree on recorded receipts, expense allocations, or settlement payments, resolution must be handled mutually among group participants. FairShare provides non-repudiable audit logs to assist members in verifying transaction chronology.
          </li>
        </ul>
      </DocumentSection>

      {/* 6. UPI Deep-Links & Third-Party Payment Apps */}
      <DocumentSection id="upi-payments" title="6. UPI Deep-Links & Third-Party Payment Apps">
        <p>
          When you click &ldquo;Settle via UPI&rdquo; or scan a dynamic settlement QR code:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>The QR code contains a standard National Payments Corporation of India (NPCI) Bharat UPI URI (e.g., <code>upi://pay?pa=...&amp;pn=...&amp;am=...</code>).</li>
          <li>The payment transaction executes entirely within your external UPI client (Google Pay, PhonePe, Paytm, BHIM, Cred, or your respective bank app).</li>
          <li>FairShare does not process the payment gateway transaction and does not charge transaction fees or take payment processing liability. Payment confirmation status entered into FairShare reflects ledger records, not automated bank clearing verification.</li>
        </ul>
      </DocumentSection>

      {/* 7. User Conduct & Acceptable Use Policy */}
      <DocumentSection id="user-conduct" title="7. User Conduct & Acceptable Use Policy">
        <p>
          You agree not to engage in any prohibited activity, including but not limited to:
        </p>
        <ol className="list-decimal pl-5 space-y-2">
          <li>Using the platform for money laundering, fraudulent claims, fictitious invoices, or unlawful commercial gambling.</li>
          <li>Attempting to bypass authentication checks, probing unauthorized API endpoints, or exploiting broken object-level authorization (IDOR).</li>
          <li>Subjecting the services to automated denial-of-service attacks, scraping, or sending requests exceeding platform rate limits.</li>
          <li>Harassing, threatening, or impersonating other users, friends, or platform administrators.</li>
          <li>Injecting malicious software, scripts, or hostile payloads into receipt fields, descriptions, or file inputs.</li>
        </ol>
      </DocumentSection>

      {/* 8. User Content & Audit Accountability */}
      <DocumentSection id="audit-trails" title="8. User Content & Audit Accountability">
        <p>
          You retain full ownership of all transaction descriptions, amounts, and metadata you submit to FairShare (&ldquo;User Content&rdquo;). However, by posting User Content within shared groups:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>You grant FairShare a non-exclusive license to process, store, and display this data to other authorized members of your groups.</li>
          <li>To prevent clandestine modifications and fraud, our system records an audit entry in the activity stream whenever an expense is created, edited, or removed, noting the author and the specific field changes.</li>
        </ul>
      </DocumentSection>

      {/* 9. Intellectual Property Ownership */}
      <DocumentSection id="ip-rights" title="9. Intellectual Property Ownership">
        <p>
          All software code, user interface designs, mathematical reduction implementations, trademarks, logos, and graphics associated with Owino and FairShare are the exclusive intellectual property of Owino FairShare Technologies Private Limited or its open-source contributors. No right, title, or interest is transferred to you except for the limited license to use the service for its intended personal and group accounting purposes.
        </p>
      </DocumentSection>

      {/* 10. Service Availability & Maintenance */}
      <DocumentSection id="availability" title="10. Service Availability & Maintenance">
        <p>
          We strive to provide continuous platform availability with high reliability. However, the services are provided on an &ldquo;AS IS&rdquo; and &ldquo;AS AVAILABLE&rdquo; basis without warranties of uninterrupted operation. We may perform scheduled infrastructure maintenance, database upgrades, or security patching resulting in temporary service downtime.
        </p>
      </DocumentSection>

      {/* 11. Limitation of Liability & Disclaimers */}
      <DocumentSection id="liability" title="11. Limitation of Liability & Disclaimers">
        <DocumentCallout type="notice" title="Limitation of Contractual Liability">
          <p>
            To the maximum extent permitted by applicable Indian law, Owino FairShare Technologies Pvt. Ltd., its directors, employees, and technology partners shall not be liable for any indirect, incidental, punitive, or consequential damages arising from:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 mt-2">
            <li>Discrepancies in bilateral debt calculations resulting from erroneous or incomplete manual input by users.</li>
            <li>Failures, chargebacks, or network errors occurring in third-party UPI payment applications or banking systems.</li>
            <li>Loss of access, unauthorized account takeover due to compromised user credentials, or service interruptions.</li>
          </ul>
        </DocumentCallout>
      </DocumentSection>

      {/* 12. Account Suspension & Termination */}
      <DocumentSection id="suspension" title="12. Account Suspension & Termination">
        <p>
          You may terminate your account at any time via Account Settings. We reserve the right to suspend or terminate access to any user who violates these Terms, attempts system compromise, or engages in fraudulent behavior, with or without prior notice.
        </p>
      </DocumentSection>

      {/* 13. Governing Law & Dispute Resolution */}
      <DocumentSection id="governing-law" title="13. Governing Law & Dispute Resolution">
        <p>
          These Terms and any dispute or claim arising out of or in connection with them shall be governed by and construed in accordance with the laws of India, including the <em>Information Technology Act, 2000</em> and the <em>Indian Contract Act, 1872</em>.
        </p>
        <p>
          The competent courts situated in <strong>Bengaluru, Karnataka, India</strong> shall have exclusive jurisdiction to settle any legal dispute, controversy, or proceeding arising under or in relation to these Terms.
        </p>
      </DocumentSection>

      {/* 14. Legal Notices & Communications */}
      <DocumentSection id="contact" title="14. Legal Notices & Communications">
        <p>
          Any formal legal notices, compliance queries, or contractual questions should be directed to:
        </p>
        <DocumentCallout type="info" title="Corporate Legal Office">
          <div className="space-y-1 font-mono text-xs">
            <p><strong>Legal Department:</strong> Owino FairShare Technologies Private Limited</p>
            <p><strong>Registered Office:</strong> FinTech Innovation Hub, 4th Block Koramangala, Bengaluru, Karnataka 560034, India</p>
            <p><strong>Email:</strong> <a href="mailto:support@owino.app" className="text-[#34D399] underline print:text-[#065F46]">support@owino.app</a></p>
            <p><strong>Corporate Identity:</strong> U72900KA2026PTC001892</p>
          </div>
        </DocumentCallout>
      </DocumentSection>
    </DocumentLayout>
  );
}
