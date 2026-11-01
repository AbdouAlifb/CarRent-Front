import clsx from 'clsx';
import type { ReactNode } from 'react';
import { usePreferences } from '@/app/state/preferences';
import { Alert, Icon, Pill, Skeleton } from '@/design-system';
import type { Quote, RefundTier } from '@/services/domain';
import { PriceRow } from '@/components/pricing/PriceLines';
import { CheckoutSection } from '../CheckoutSection';
import { refundSummary } from './checkoutForm';
import styles from './PaymentSection.module.css';

const MODE_COPY = {
  full: {
    title: 'Totalité pré-autorisée en ligne',
    sub: 'Votre carte est pré-autorisée du total, puis débitée quand une agence confirme. Rien à régler à l’agence, hors caution.',
  },
  commission_only: {
    title: 'Frais de service en ligne, le reste à l’agence',
    sub: 'Seuls les frais de service Cardnd sont pré-autorisés en ligne ; le solde se règle en espèces à la prise en charge.',
  },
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

/**
 * «3 Paiement»: the platform payment mode, how the pre-authorisation works, where the Stripe card form opens
 * (the card step sheet, after «Pré-autoriser»), coupon, currency and refund summary.
 */
export function PaymentSection({ quote, refund, couponField, error, payButton }: Props) {
  const { currency, money } = usePreferences();
  const copy = MODE_COPY[quote?.paymentMode ?? 'full'];
  return (
    <CheckoutSection n={3} title="Paiement">
      <div className={styles.paymode}>
        <div className={styles.modeHead}>
          <div className={styles.modeText}>
            <b>{copy.title}</b>
            <span className="t-small t-muted">{copy.sub}</span>
          </div>
          <Pill tone="mint">Défini par Cardnd</Pill>
        </div>
        <div className={styles.modeLines}>
          <PriceRow
            label="Aujourd'hui, pré-autorisé"
            value={quote ? money(quote.payOnline) : <Skeleton width={90} height={20} />}
            valueClassName={clsx('t-display', styles.today)}
          />
          {quote && quote.payAtPickup > 0 && (
            <PriceRow label="À l'agence, en espèces" value={money(quote.payAtPickup)} />
          )}
        </div>
      </div>

      <Alert tone="ok" icon="lock" className={styles.mt14}>
        <b>Votre carte est pré-autorisée, pas débitée.</b> Aucune agence ne confirme ? La pré-autorisation est libérée,
        vous ne payez rien.
      </Alert>
      <div className={styles.tl}>
        <div>
          <b>Aujourd'hui</b>Montant bloqué sur votre carte
        </div>
        <div>
          <b>Une agence confirme</b>Le débit a lieu à ce moment
        </div>
        <div>
          <b>Jour J</b>Bon QR + code PIN à l'agence
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.cardHead}>
          <h3>Carte bancaire</h3>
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
            <b>Formulaire de carte sécurisé Stripe</b>
            <span>Il s’ouvre après « Pré-autoriser », avec le montant exact bloqué sur votre carte.</span>
          </span>
        </div>
        <p className={clsx('t-small t-muted', styles.mt10)}>
          Paiement traité par Stripe. Vos coordonnées bancaires ne transitent jamais par Cardnd.
        </p>
      </div>

      {couponField}

      {currency !== 'MAD' && (
        <Alert tone="warn" icon="globe" className={styles.mt12}>
          Votre carte est débitée en {currency}, au taux de Cardnd au moment du paiement : le montant exact s’affiche
          avant la validation de la carte. Les montants en {currency} de cette page sont indicatifs
          {quote && quote.payAtPickup > 0 ? ' ; le solde à l’agence se règle en MAD' : ''}.
        </Alert>
      )}
      {refund && refund.length > 0 && (
        <Alert tone="ok" icon="calendar" className={clsx(styles.mt12, styles.neutral)}>
          Si vos plans changent : <b>{refundSummary(refund)}</b>
        </Alert>
      )}
      {error}
      {payButton}
    </CheckoutSection>
  );
}
