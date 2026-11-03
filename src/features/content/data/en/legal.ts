/*
 * English legal texts, verbatim from the legacy catalogue `en.json › privacy`.
 * The terms («Politiques Client B2C» v1.3) have no English version in the legacy site: `TERMS` is absent here
 * and `getContent('en')` falls back to the French text (see MISSING_EN in ../index.ts).
 */
import type { LegalDocument } from '../types';

/** «Privacy Policy» (5 August 2026), same sections and anchors as the French page. */
export const PRIVACY: LegalDocument = {
  badge: 'Public document · Law 09-08 compliance',
  title: 'Privacy Policy',
  subtitle:
    'How Cardnd collects, uses and protects your personal data — including your card payments, which are processed by Stripe and never stored on our servers.',
  updated: 'Last updated: 5 August 2026',
  audience: 'Cardnd customers & visitors',
  tocTitle: 'Contents',
  chip: { label: 'Secure payment — Stripe, PCI-DSS Level 1', href: '#section-7' },
  parts: [
    {
      sections: [
        {
          id: 'section-1',
          num: '1',
          title: 'Who we are & scope',
          blocks: [
            {
              type: 'p',
              text: 'Cardnd is a platform that connects renters (Customers) with independent car rental agencies (Agencies) in Morocco. We act as an intermediary to facilitate listings, bookings, messaging, and payments. This policy explains what personal data we collect, how we use it, who we share it with, and your rights under Moroccan Law 09-08.',
            },
          ],
        },
        {
          id: 'section-2',
          num: '2',
          title: 'Data we collect',
          blocks: [
            {
              type: 'list',
              items: [
                'Account & profile: name, email, phone, password hash, language, city.',
                'Identity & driving: national ID/passport number, driver’s license details (provided to Agencies at pickup).',
                'Booking & rental details: selected car, dates/times, pickup/return locations, options, price, deposit.',
                'Payments: transaction data (amount, currency, status, Stripe payment identifiers); card details are entered into and handled directly by Stripe — we never store the full card number or the CVC (see section 7).',
                'Communications: messages, support tickets, ratings/reviews.',
                'Device & analytics: IP address, device/browser, app version, usage events, referring pages (e.g., via Google Analytics, Meta Pixel).',
                'Location (optional): city selection or approximate IP-based geolocation for search relevance.',
              ],
            },
          ],
        },
        {
          id: 'section-3',
          num: '3',
          title: 'Sources of data',
          blocks: [
            {
              type: 'list',
              items: [
                'You: information you provide when creating an account, booking, chatting, or contacting support.',
                'Automatic collection: cookies, local storage, SDKs, and server logs.',
                'Third parties: payment processors, fraud-prevention tools, and Agencies (e.g., pickup/return confirmation).',
              ],
            },
          ],
        },
        {
          id: 'section-4',
          num: '4',
          title: 'Purposes & legal bases',
          blocks: [
            {
              type: 'list',
              items: [
                'Provide and improve the platform: fulfill bookings, process payments, operate support (contract).',
                'Safety & fraud prevention: verify identity, detect abuse, secure accounts (legitimate interests/legal obligations).',
                'Communications: transactional emails/SMS, service notifications (contract/legitimate interests).',
                'Marketing with consent: optional product news and offers (consent, opt-out anytime).',
                'Compliance: tax, accounting, legal requests from competent authorities (legal obligation).',
              ],
            },
          ],
        },
        {
          id: 'section-5',
          num: '5',
          title: 'How we use your data',
          blocks: [
            {
              type: 'list',
              items: [
                'Create/manage accounts, authenticate users, and maintain session security.',
                'Enable listings, pricing, search, checkout, deposits, and refunds.',
                'Share necessary booking data with the chosen Agency for vehicle handover.',
                'Provide support through in-app chat and email, including dispute assistance.',
                'Analyze usage, fix bugs, and improve performance and UX.',
              ],
            },
          ],
        },
        {
          id: 'section-6',
          num: '6',
          title: 'Sharing & recipients',
          blocks: [
            {
              type: 'list',
              items: [
                'Agencies: receive booking, driver, and contact details to prepare the vehicle and verify documents.',
                'Payment processor: Stripe, to handle pre-authorisations, charges, refunds, and fraud checks (see section 7).',
                'Analytics & marketing tools: aggregated/limited data for measurement (e.g., Google Analytics, Meta Pixel).',
                'Cloud & infrastructure providers: hosting, storage, CDN, email delivery, and logging services.',
                'Law enforcement or authorities: when required by applicable law.',
              ],
            },
          ],
        },
        {
          id: 'section-7',
          num: '7',
          title: 'Online payments, card data & Stripe',
          key: true,
          blocks: [
            {
              type: 'intro',
              text: 'Cardnd offers secure online payment by bank card. Payments are processed by Stripe, a payment service provider certified PCI-DSS Level 1 — the highest certification level in the payment card industry. Cardnd never hosts, processes, or stores your full card number.',
            },
            {
              type: 'sub',
              title: '7.1 Who processes your payment',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Card payment processing is performed by Stripe (Stripe, Inc. and its affiliated entities, including Stripe Payments Europe, Ltd.).',
                    "Stripe acts as an independent data controller for the payment data it collects, and as Cardnd's processor for executing the transaction.",
                    'Stripe is certified PCI-DSS Level 1 (Service Provider Level 1) and supports Strong Customer Authentication (3-D Secure / SCA).',
                    'The merchant account used to collect payments is held by VCTRUM INC. (Canada), the entity operating the Cardnd platform; funds settle in Canada.',
                    "Stripe's privacy policy: https://stripe.com/privacy",
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.2 Card data: what we see and what we never see',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Your card details (number, expiry date, CVC security code) are entered into an encrypted payment field hosted by Stripe — Stripe Elements on the website, Stripe PaymentSheet in the mobile app.',
                    "Those details are transmitted directly to Stripe and never pass through Cardnd's servers.",
                    'Cardnd NEVER stores: the full card number (PAN), the card security code (CVC/CVV), or your PIN.',
                    'Cardnd stores only: the Stripe transaction identifier (PaymentIntent), the charge identifier, the amount, the currency, the exchange rate applied, the payment status, timestamps and, where applicable, the refund identifier — all linked to your booking.',
                    'All communications are encrypted in transit (TLS/HTTPS).',
                    '3-D Secure strong authentication, when requested, is performed by your bank: Cardnd never has access to your banking credentials.',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.3 How the payment works: pre-authorisation, then capture',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'When you book, your card is PRE-AUTHORISED: the amount is placed on hold, but no money is taken.',
                    'Your request is then sent to our partner rental agencies for acceptance.',
                    'You are charged ONLY when an agency confirms your booking: at that point the pre-authorisation is captured and the amount is actually debited.',
                    'If no agency confirms, or if the booking is declined or cancelled before confirmation, the pre-authorisation is released and you are never charged.',
                    'The exact amount to be charged, the currency and any balance payable on site are shown to you before you validate the payment.',
                    'Once the booking is confirmed you receive a confirmation email with your booking voucher (code and QR code).',
                    'If a payment fails, the booking stays awaiting payment and you can retry; a booking left unpaid is automatically abandoned after a short delay.',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.4 Currencies and conversion',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Reference prices are in Moroccan dirhams (MAD). You may choose to be charged in MAD, EUR or USD.',
                    'When a currency other than MAD is selected, the amount is converted at the rate applied by Cardnd at the time of payment; that rate includes an exchange margin, and the final amount is displayed to you before confirmation.',
                    'Your bank may apply its own currency conversion or international transaction fees, independently of Cardnd.',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.5 Refunds and cancellations',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Refunds are issued by Stripe back to the original payment method: we cannot refund to a different card or account.',
                    'If the booking has not yet been confirmed by an agency, there is nothing to refund: the pre-authorisation is simply released and no money was ever taken.',
                    'After confirmation, the refunded amount depends on how far in advance you cancel relative to the pickup time, according to the cancellation policy shown before payment and restated in your booking.',
                    'How quickly the funds appear on your account depends on your bank, typically 5 to 10 business days.',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.6 Fraud prevention',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Stripe analyses transactions to detect and prevent fraud (notably via Stripe Radar). For this purpose Stripe may collect and process technical data: IP address, device and browser characteristics, and behavioural signals related to the transaction.',
                    'Cardnd may refuse, suspend or cancel a suspicious transaction and retain the records needed to handle a fraud case or a chargeback dispute.',
                    'Legal bases: legitimate interest (platform security) and legal obligations (fraud and money-laundering prevention).',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.7 Payment-related sharing and transfers',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Shared with Stripe: the amount, currency, booking reference, your name, your email address, and the technical data required for fraud checks.',
                    'Shared with the rental agency: confirmation that the booking was paid online and, where applicable, the balance due on site — NEVER your card data.',
                    'Payment processing involves transferring data outside Morocco, notably to the European Union, the United States and Canada, under appropriate contractual and technical safeguards (see section 8).',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.8 Retention of payment data',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Transaction records (amount, currency, status, Stripe identifiers, refunds) are kept for the applicable accounting and tax retention period, then deleted or anonymised.',
                    'These records contain no usable card data.',
                    'Deleting your account does not delete the accounting records we are legally required to keep.',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.9 Your rights over payment data',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'You can request access to, correction of, or deletion of the payment data held by Cardnd by writing to privacy@cardnd.com.',
                    'For data Stripe processes as an independent controller, submit your request to Stripe via https://stripe.com/privacy.',
                    'To dispute a charge, write to support@cardnd.com first: we can trace the transaction from its Stripe reference and, where warranted, trigger the refund.',
                  ],
                },
              ],
            },
            { type: 'link', label: 'Stripe Privacy Policy', href: 'https://stripe.com/privacy' },
            {
              type: 'callout',
              alert: true,
              text: 'Cardnd will never ask you for your full card number, your CVC security code, or your banking credentials by email, phone, WhatsApp, or chat. Report any such request to support@cardnd.com.',
            },
          ],
        },
        {
          id: 'section-8',
          num: '8',
          title: 'International transfers',
          blocks: [
            {
              type: 'p',
              text: 'Your data may be processed outside Morocco by trusted providers, notably our payment processor Stripe (European Union, United States, Canada). We use appropriate safeguards (e.g., standard contractual clauses, technical and organisational security controls) to protect your information.',
            },
          ],
        },
        {
          id: 'section-9',
          num: '9',
          title: 'Cookies & similar technologies',
          blocks: [
            {
              type: 'list',
              items: [
                'Essential cookies: required for login, security, and core features.',
                'Analytics cookies: to measure usage and improve the product.',
                'Marketing pixels/SDKs: only with your consent where required.',
                'You can manage preferences in your browser/app settings; blocking essential cookies may break functionality.',
              ],
            },
          ],
        },
        {
          id: 'section-10',
          num: '10',
          title: 'Data retention',
          blocks: [
            {
              type: 'list',
              items: [
                'Account data: kept while your account is active and for a limited period after deletion for compliance and dispute handling.',
                'Booking records: retained to meet legal/tax requirements and for fraud prevention.',
                'Support messages: retained for service quality and to handle follow-up issues.',
                'We periodically review and delete or anonymize data that is no longer needed.',
              ],
            },
          ],
        },
        {
          id: 'section-11',
          num: '11',
          title: 'Your rights (Law 09-08)',
          blocks: [
            {
              type: 'list',
              items: [
                'Access and obtain a copy of your data.',
                'Rectify inaccurate or incomplete data.',
                'Request deletion where applicable (e.g., when data is no longer necessary).',
                'Object to certain processing or withdraw consent where we rely on consent.',
                'Lodge a complaint with the Moroccan data protection authority (CNDP).',
              ],
            },
          ],
        },
        {
          id: 'section-12',
          num: '12',
          title: 'Security',
          blocks: [
            {
              type: 'list',
              items: [
                'Industry-standard encryption in transit, hardened infrastructure, and access controls.',
                'Regular monitoring, backups, and audit logs to detect and respond to incidents.',
                'No method of transmission or storage is 100% secure; we work continually to improve safeguards.',
              ],
            },
          ],
        },
        {
          id: 'section-13',
          num: '13',
          title: 'Children’s privacy',
          blocks: [
            {
              type: 'p',
              text: 'Cardnd is not directed to children under 16. If we learn that we have collected personal data from a child without proper consent, we will delete it.',
            },
          ],
        },
        {
          id: 'section-14',
          num: '14',
          title: 'Changes to this policy',
          blocks: [
            {
              type: 'p',
              text: 'We may update this Privacy Policy from time to time. Material changes will be notified in-app or by email. Continued use after changes means you accept the updated policy.',
            },
          ],
        },
        {
          id: 'section-15',
          num: '15',
          title: 'Contact & DPO',
          blocks: [
            {
              type: 'p',
              text: 'For privacy requests or questions, contact privacy@cardnd.com. No Data Protection Officer (DPO) is appointed at this time.',
            },
          ],
        },
      ],
    },
  ],
  footnote:
    'This policy summarizes how Cardnd processes personal data to operate the marketplace. Some features may vary by Agency and payment method.',
};
