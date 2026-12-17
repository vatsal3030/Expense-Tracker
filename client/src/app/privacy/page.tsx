'use client';

import React from 'react';
import DocumentLayout from '@/components/docs/DocumentLayout';
import { DocumentSection, DocumentCallout } from '@/components/docs/DocumentSection';

const PRIVACY_TOC = [
  { id: 'introduction', title: '1. Introduction & Data Fiduciary Scope' },
  { id: 'data-collected', title: '2. Personal Data We Collect & Process' },
  { id: 'purposes', title: '3. Legal Grounds & Purposes of Processing' },
  { id: 'receipt-scanning', title: '4. Receipt Scanning & Google Gemini API' },
  { id: 'storage-processors', title: '5. Data Storage & Sub-Processors' },
  { id: 'security-controls', title: '6. Security Architecture & Encryption' },
  { id: 'data-retention', title: '7. Retention & Automatic Purge Schedule' },
  { id: 'user-rights', title: '8. Your Rights as a Data Principal' },
  { id: 'erasure-workflow', title: '9. Erasure & Account Deletion Requests' },
  { id: 'children-data', title: '10. Protection of Children’s Data' },
  { id: 'telemetry-cookies', title: '11. Technical Telemetry & Cookies' },
  { id: 'grievance-redressal', title: '12. Grievance Redressal & Contact' },
  { id: 'modifications', title: '13. Policy Changes & Versioning' },
];

export default function PrivacyPolicyPage() {
  return (
    <DocumentLayout
      title="Privacy & Data Protection Policy"
      description="Clear, transparent terms detailing how Owino (FairShare) processes, protects, and isolates your digital personal data under applicable Indian data privacy regulations."
      documentCategory="Legal & Data Governance"
      effectiveDate="October 28, 2026"
      lastUpdated="November 12, 2026"
      version="2.4"
      toc={PRIVACY_TOC}
      activeDocument="privacy"
    >
      {/* 1. Introduction & Data Fiduciary Scope */}
      <DocumentSection id="introduction" title="1. Introduction & Data Fiduciary Scope">
        <p>
          Owino FairShare Technologies Private Limited (&ldquo;FairShare&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;) operates the cloud-native expense sharing, group bill ledger, and debt minimization platform accessible via web and mobile interfaces.
        </p>
        <p>
          We operate as a <strong>Data Fiduciary</strong> in respect of the digital personal data collected from individuals (&ldquo;Data Principals&rdquo;) who register for, access, or interact with our services. This Policy sets forth the specific categories of data processed, the operational necessity behind each category, the stringent technical safeguards enforced, and the statutory rights available to you under the <em>Digital Personal Data Protection Act, 2023 (DPDP Act)</em> and the <em>Information Technology Act, 2000</em>.
        </p>
        <DocumentCallout type="info" title="Privacy-First Product Commitment">
          FairShare is architected with a non-commercial data mandate. We do not sell, rent, monetize, or broker your personal information or financial ledgers to advertising exchanges, data aggregators, or marketing networks.
        </DocumentCallout>
      </DocumentSection>

      {/* 2. Personal Data We Collect & Process */}
      <DocumentSection id="data-collected" title="2. Personal Data We Collect & Process">
        <p>
          In adherence to the principle of <em>Data Minimization</em>, FairShare collects only the personal information strictly required to maintain accurate shared accounting records and enable bilateral debt settlements:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Identity &amp; Profile Data:</strong> Full name, verified email address, chosen username, optional avatar URL (or selected in-app avatar identifier), and user ID.
          </li>
          <li>
            <strong>Social &amp; Invite Identifiers:</strong> Mobile telephone numbers provided voluntarily for friend lookups, direct peer invitations, or automated guest placeholder mapping during Splitwise migrations.
          </li>
          <li>
            <strong>Financial Settlement Identifiers:</strong> UPI Virtual Payment Address (VPA, such as <code>username@okhdfcbank</code>) provided by members to generate direct payment QR codes. <em>We never request, handle, or store debit/credit card numbers, banking credentials, CVVs, or UPI PINs.</em>
          </li>
          <li>
            <strong>Ledger &amp; Shared Expense Records:</strong> Transaction descriptions, total amounts, date timestamps, split configurations, category classifications, and settlement payment receipts entered into groups.
          </li>
          <li>
            <strong>System &amp; Device Telemetry:</strong> Anonymized request logs, client IP address for brute-force rate limiting, and browser user-agent tokens strictly used for active session integrity.
          </li>
        </ul>
      </DocumentSection>

      {/* 3. Legal Grounds & Purposes of Processing */}
      <DocumentSection id="purposes" title="3. Legal Grounds & Purposes of Processing">
        <p>
          We process personal data solely on lawful grounds established under applicable law:
        </p>
        <ol className="list-decimal pl-5 space-y-2">
          <li>
            <strong>Performance of Contract:</strong> To calculate net balances, simplify shared group transfers, track group expenditures, and maintain your bilateral ledgers.
          </li>
          <li>
            <strong>Explicit Consent:</strong> Provided by you upon account creation, profile configuration, and third-party authentication handshakes.
          </li>
          <li>
            <strong>Platform Integrity &amp; Security:</strong> To enforce API rate limits (e.g. 15 authentication attempts per 15 minutes), prevent cross-tenant IDOR access, and maintain non-repudiable audit trails.
          </li>
        </ol>
      </DocumentSection>

      {/* 4. Receipt Scanning & Google Gemini API */}
      <DocumentSection id="receipt-scanning" title="4. Receipt Scanning & Google Gemini API">
        <p>
          Receipt scanning is completely optional. When you choose <strong>Scan Receipt</strong> to pre-fill an expense or itemized bill:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>On-Device Compression &amp; Transmission:</strong> Your selected image is compressed in your browser and transmitted over TLS to our API, which forwards the image to <strong>Google&apos;s Gemini API</strong> solely for text and line-item extraction.
          </li>
          <li>
            <strong>No Image Retention by Owino:</strong> Owino discards the uploaded image immediately after extraction finishes. We do not save receipt photos to disk, object storage, or our database.
          </li>
          <li>
            <strong>Third-Party API Processing:</strong> Images sent for extraction are processed by Google under the applicable Gemini API terms and privacy policies. Do not upload sensitive identity documents or payment cards through the receipt scanner.
          </li>
          <li>
            <strong>Manual Review Required:</strong> Extracted text and totals can contain errors on faded, handwritten, or angled bills. Always review and confirm the values against your original receipt before saving an expense.
          </li>
        </ul>
      </DocumentSection>

      {/* 5. Data Storage & Sub-Processors */}
      <DocumentSection id="storage-processors" title="5. Data Storage & Sub-Processors">
        <p>
          FairShare utilizes carefully vetted infrastructure sub-processors that maintain industry-standard security certifications:
        </p>
        <div className="overflow-x-auto my-4">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/[0.09] print:border-[#D1D5DB] text-[#A1A1AA] print:text-[#111827]">
                <th className="py-2.5 pr-4 font-bold">Sub-Processor</th>
                <th className="py-2.5 pr-4 font-bold">Role / Service</th>
                <th className="py-2.5 pr-4 font-bold">Location</th>
                <th className="py-2.5 font-bold">Security Standard</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] print:divide-[#E5E7EB] text-[#D4D4D8] print:text-[#1F2937]">
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#F5F5F7] print:text-[#111827]">Supabase / PostgreSQL</td>
                <td className="py-2.5 pr-4">Auth Tokens &amp; Relational Ledger Storage</td>
                <td className="py-2.5 pr-4">ap-southeast-2 (Sydney)</td>
                <td className="py-2.5">SOC2 Type II, ISO 27001</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#F5F5F7] print:text-[#111827]">Amazon Web Services (AWS EC2)</td>
                <td className="py-2.5 pr-4">API Microservices, NGINX Gateway, Next.js</td>
                <td className="py-2.5 pr-4">eu-north-1 (Stockholm)</td>
                <td className="py-2.5">SOC2, PCI-DSS Level 1, ISO 27001</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#F5F5F7] print:text-[#111827]">Upstash / Redis</td>
                <td className="py-2.5 pr-4">In-Memory Cache &amp; Rate Limiting</td>
                <td className="py-2.5 pr-4">Multi-Region Cloud</td>
                <td className="py-2.5">TLS In-Flight &amp; At-Rest Encryption</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#F5F5F7] print:text-[#111827]">Google Gemini API</td>
                <td className="py-2.5 pr-4">Optional Receipt Text Extraction (only when you tap Scan Receipt)</td>
                <td className="py-2.5 pr-4">Google Cloud</td>
                <td className="py-2.5">TLS In-Transit (not stored by Owino)</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#F5F5F7] print:text-[#111827]">Frankfurter FX API</td>
                <td className="py-2.5 pr-4">Read-Only Real-time Currency Exchange Rates</td>
                <td className="py-2.5 pr-4">European Union</td>
                <td className="py-2.5">Public Open API (Zero PII Transmitted)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </DocumentSection>

      {/* 6. Security Architecture & Encryption */}
      <DocumentSection id="security-controls" title="6. Security Architecture & Encryption">
        <p>
          We employ multi-layered technological controls to protect financial records against unauthorized access, eavesdropping, or tampering:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Transport Layer Security:</strong> All client-to-server and inter-service communications enforce 256-bit TLS v1.2/v1.3 encryption with HTTP Strict Transport Security (HSTS) preloading.
          </li>
          <li>
            <strong>Row-Level Data Isolation:</strong> Every API endpoint queries entities using server-verified authentication IDs (<code>req.user.id</code>). Users cannot query, modify, or export groups or settlements unless active membership is confirmed in the database.
          </li>
          <li>
            <strong>Authenticated WebSockets:</strong> Real-time Socket.IO communication requires cryptographically signed JWT authorization tokens. Clients are restricted exclusively to their own verified notification and group rooms.
          </li>
          <li>
            <strong>Zero Raw SQL Vulnerabilities:</strong> 100% of database operations execute through Prisma ORM parameterized queries, eliminating SQL injection vectors.
          </li>
        </ul>
      </DocumentSection>

      {/* 7. Retention & Automatic Purge Schedule */}
      <DocumentSection id="data-retention" title="7. Retention & Automatic Purge Schedule">
        <p>
          Personal data is retained only for the duration of an active user account. When you delete a group or close your account:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>Personal profile data, avatar associations, and email records are permanently deleted from database records.</li>
          <li>Shared group expenses where other active members require ongoing historical accounting are pseudonymized to preserve group ledger balance integrity.</li>
          <li>In-memory session tokens and Redis caches are invalidated immediately upon logout or status revocation.</li>
        </ul>
      </DocumentSection>

      {/* 8. Your Rights as a Data Principal */}
      <DocumentSection id="user-rights" title="8. Your Rights as a Data Principal">
        <p>
          Under Section 11 to 14 of the Digital Personal Data Protection Act, 2023, you are entitled to the following statutory rights:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Right to Access Summary:</strong> You may request a complete export of your personal data and ledger history via the in-app Reports and Export tools.
          </li>
          <li>
            <strong>Right to Correction &amp; Updation:</strong> You can modify your name, default currency, avatar, and contact details anytime within Account Settings.
          </li>
          <li>
            <strong>Right to Erasure:</strong> You can initiate full account closure, prompting complete deletion of your personal records.
          </li>
          <li>
            <strong>Right to Grievance Redressal:</strong> You can submit privacy concerns or suspected unauthorized processing to our designated Grievance Officer.
          </li>
          <li>
            <strong>Right to Nominate:</strong> You may designate an individual who shall, in the event of death or incapacity, exercise your rights as a Data Principal.
          </li>
        </ul>
      </DocumentSection>

      {/* 9. Erasure & Account Deletion Requests */}
      <DocumentSection id="erasure-workflow" title="9. Erasure & Account Deletion Requests">
        <p>
          To exercise your right of erasure, navigate to <strong>Settings → Account Preferences → Delete Account</strong> or transmit a formal deletion request to <a href="mailto:vatsalvadgama06@gmail.com" className="text-[#34D399] underline underline-offset-4 hover:text-[#10B981] print:text-[#065F46]">vatsalvadgama06@gmail.com</a> using your registered email address.
        </p>
        <p>
          Account deletion requests are reviewed and fulfilled within 7 business days following authentication confirmation.
        </p>
      </DocumentSection>

      {/* 10. Protection of Children’s Data */}
      <DocumentSection id="children-data" title="10. Protection of Children’s Data">
        <p>
          FairShare is designed for adult financial collaboration, roommates, co-travelers, and project teams. We do not knowingly solicit or process the personal data of individuals under eighteen (18) years of age without verifiable parental consent. If we become aware that a child has created an unauthorized account, the account and associated records will be purged promptly.
        </p>
      </DocumentSection>

      {/* 11. Technical Telemetry & Cookies */}
      <DocumentSection id="telemetry-cookies" title="11. Technical Telemetry & Cookies">
        <p>
          We utilize essential first-party cookies and browser local storage strictly required for authentication state retention (Supabase JWT session tokens) and theme preferences. We do not deploy third-party advertising cookies, cross-site trackers, or behavioral profiling scripts.
        </p>
      </DocumentSection>

      {/* 12. Grievance Redressal & Contact */}
      <DocumentSection id="grievance-redressal" title="12. Grievance Redressal & Contact">
        <p>
          In accordance with the DPDP Act, 2023 and the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, any questions, notices, or grievances regarding personal data processing may be submitted to:
        </p>
        <DocumentCallout type="grievance" title="Statutory Grievance Officer">
          <div className="space-y-1 font-mono text-xs">
            <p><strong>Designation:</strong> Data Protection &amp; Grievance Officer</p>
            <p><strong>Entity:</strong> Owino FairShare Technologies Private Limited</p>
            <p><strong>Address:</strong> FinTech Innovation Hub, 4th Block Koramangala, Bengaluru, Karnataka 560034, India</p>
            <p><strong>Official Email:</strong> <a href="mailto:vatsalvadgama06@gmail.com" className="text-[#34D399] underline print:text-[#065F46]">vatsalvadgama06@gmail.com</a></p>
            <p><strong>Response Turnaround:</strong> Maximum 15 business days as stipulated by applicable statutory guidelines.</p>
          </div>
        </DocumentCallout>
      </DocumentSection>

      {/* 13. Policy Changes & Versioning */}
      <DocumentSection id="modifications" title="13. Policy Changes & Versioning">
        <p>
          We reserve the right to periodically update this Policy to reflect evolving product capabilities, statutory rulemaking, or regulatory directives. Significant updates impacting user rights will be highlighted through in-app notices or direct email communication prior to the revised policy becoming effective.
        </p>
        <p className="text-xs text-[#8A8A94] font-mono pt-4 border-t border-white/[0.08]">
          Document Identifier: FS-LEGAL-DPDP-2026-V2.4 • Effective Date: October 28, 2026 • Verified for Production
        </p>
      </DocumentSection>
    </DocumentLayout>
  );
}
