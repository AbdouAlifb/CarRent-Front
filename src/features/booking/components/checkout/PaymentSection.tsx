import clsx from 'clsx';
import type { ReactNode } from 'react';
import { useFormat, usePreferences } from '@/app/state/preferences';
import { Alert, Icon, Pill, Skeleton } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { Quote, RefundTier } from '@/services/domain';
import { PriceRow } from '@/components/pricing/PriceLines';
import { messages } from '../../i18n';
import { CheckoutSection } from '../CheckoutSection';
import { todayCharge } from './charge';
import { refundSummary } from './checkoutForm';
import styles from './PaymentSection.module.css';

/** The platform payment mode in words (message keys). */
const MODE_COPY = {
  full: { title: 'mode.full.title', sub: 'mode.full.sub' },
  commission_only: { title: 'mode.commissionOnly.title', sub: 'mode.commissionOnly.sub' },
} as const;

interface Props {
  quote: Quote | undefined;
  refund: RefundTier[] | undefined;
  /** «Ajouter un code promo» / the coupon field with «Appliquer». */
  couponField: ReactNode;
  /** API error after «Pré-autoriser». */
  error?: ReactNode;
  /** The pay button (desktop; the mobile one is in the sticky bar). */
  payButton: ReactNode;
}

const bold = (c: ReactNode) => <b>{c}</b>;

/**
 * «3 Paiement»: the platform payment mode, how the pre-authorisation works, where the Stripe card form opens
 * (the card step sheet, after «Pré-autoriser»), coupon, currency and refund summary.
 */
export function PaymentSection({ quote, refund, couponField, error, payButton }: Props) {
  const { currency, money } = usePreferences();
  const f = useFormat();
  const copy = MODE_COPY[quote?.paymentMode ?? 'full'];
  const t = useT(messages);
  const tp = useT(ns.payment);
  return (
    <CheckoutSection n={3} title={t('payment.title')}>
      <div className={styles.paymode}>
        <div className={styles.modeHead}>
          <div className={styles.modeText}>
            <b>{t(copy.title)}</b>
            <span className="t-small t-muted">{t(copy.sub)}</span>
          </div>
          <Pill tone="mint">{t('mode.pill')}</Pill>
        </div>
        <div className={styles.modeLines}>
          <PriceRow
            label={t('mode.today')}
            value={quote ? todayCharge(quote, currency, f) : <Skeleton width={90} height={20} />}
            valueClassName={clsx('t-display', styles.today)}
          />
          {quote && quote.payAtPickup > 0 && (
            <PriceRow label={t('summary.atAgency')} value={money(quote.payAtPickup)} />
          )}
        </div>
      </div>

      <Alert tone="ok" icon="lock" className={styles.mt14}>
        {t.rich('payment.held', { b: bold })}
      </Alert>
      <div className={styles.tl}>
        <div>{t.rich('timeline.today', { b: bold })}</div>
        <div>{t.rich('timeline.confirm', { b: bold })}</div>
        <div>{t.rich('timeline.day', { b: bold })}</div>
      </div>

      <div className={styles.card}>
        <div className={styles.cardHead}>
          <h3>{t('card.title')}</h3>
          <span className={styles.brands}>
            <Pill tone="ink">VISA</Pill>
            <Pill tone="ink">Mastercard</Pill>
          </span>
        </div>
        {/* The card form is Stripe's PaymentElement, in the card step sheet (components/payment): never an app field. */}
        <div className={styles.stripe} role="note">
          <span className={styles.stripeIc}>
            <Icon name="creditCard" size={20} strokeWidth={1.9} />
          </span>
          <span className={styles.stripeText}>
            <b>{t('card.stripe')}</b>
            <span>{t('card.stripeText')}</span>
          </span>
        </div>
        <p className={clsx('t-small t-muted', styles.mt10)}>{tp('processedBy')}</p>
      </div>

      {couponField}

      {currency !== 'MAD' && (
        <Alert tone="warn" icon="globe" className={styles.mt12}>
          {t.rich(quote && quote.payAtPickup > 0 ? 'fx.textBalance' : 'fx.text', { currency })}
        </Alert>
      )}
      {refund && refund.length > 0 && (
        <Alert tone="ok" icon="calendar" className={clsx(styles.mt12, styles.neutral)}>
          {t.rich('refund.lead', { summary: refundSummary(refund, t), b: bold })}
        </Alert>
      )}
      {error}
      {payButton}
    </CheckoutSection>
  );
}
