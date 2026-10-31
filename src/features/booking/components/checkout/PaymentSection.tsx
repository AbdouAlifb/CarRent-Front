import clsx from 'clsx';
import { useState, type ReactNode } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { usePreferences } from '@/app/state/preferences';
import { Alert, Icon, Pill, Skeleton, TextField } from '@/design-system';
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
  coupon: UseFormRegisterReturn<'coupon'>;
  couponError?: string;
  /** API error after «Pré-autoriser». */
  error?: ReactNode;
  /** The pay button (desktop; the mobile one is in the sticky bar). */
  payButton: ReactNode;
}

/** «3 Paiement»: the platform payment mode, how the pre-authorisation works, the Stripe slot, coupon and refund summary. */
export function PaymentSection({ quote, refund, coupon, couponError, error, payButton }: Props) {
  const { currency, money } = usePreferences();
  const copy = MODE_COPY[quote?.paymentMode ?? 'full'];
  const [couponOpen, setCouponOpen] = useState(!!couponError);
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
        {/* Placeholder: Stripe Elements (card number, expiry, CVC) mounts here in phase 4. No card field is ever rendered by the app itself. */}
        <div className={styles.stripe} role="note" aria-label="Emplacement du formulaire de carte Stripe">
          <span className={styles.stripeIc}>
            <Icon name="creditCard" size={20} strokeWidth={1.9} />
          </span>
          <span className={styles.stripeText}>
            <b>Formulaire de carte sécurisé Stripe</b>
            <span>Emplacement réservé : le formulaire Stripe Elements s’affiche ici.</span>
          </span>
        </div>
        <p className={clsx('t-small t-muted', styles.mt10)}>
          Paiement traité par Stripe. Vos coordonnées bancaires ne transitent jamais par Cardnd.
        </p>
      </div>

      {couponOpen || couponError ? (
        <TextField
          className={styles.mt12}
          label="Code promo (vérifié lors de la pré-autorisation)"
          placeholder="Ex. BIENVENUE"
          autoComplete="off"
          autoCapitalize="characters"
          autoFocus={couponOpen}
          error={couponError}
          {...coupon}
        />
      ) : (
        <button
          type="button"
          className={clsx('t-small', styles.couponLink)}
          aria-expanded="false"
          onClick={() => setCouponOpen(true)}
        >
          Ajouter un code promo
        </button>
      )}

      {currency !== 'MAD' && (
        <Alert tone="warn" icon="globe" className={styles.mt12}>
          Montants en {currency} indicatifs : le débit est effectué en MAD, au taux fixé au moment du paiement.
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
