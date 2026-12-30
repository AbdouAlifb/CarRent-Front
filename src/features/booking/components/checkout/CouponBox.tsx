import clsx from 'clsx';
import { useState, type FocusEvent, type Ref } from 'react';
import { useFormat } from '@/app/state/preferences';
import { Alert, Button, TextField } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { BestCoupon, CouponCheck } from '@/services/domain';
import { useCheckCoupon } from '@/services/queries';
import { messages } from '../../i18n';
import { couponSummary, isReferral, normalizeCoupon } from './coupon';
import styles from './PaymentSection.module.css';

export interface CouponBoxProps {
  value: string;
  onChange: (v: string) => void;
  error?: string;
  onError: (message: string | null) => void;
  applied: CouponCheck | null;
  onApplied: (c: CouponCheck | null) => void;
  /** Which checkout: experiences take Cardnd referral codes only. */
  kind?: 'vehicle' | 'activity';
  /** A referral code the client can use here (own code, or a friend's shared link): offered in one tap. */
  offer?: BestCoupon | null;
  inputRef?: Ref<HTMLInputElement>;
  name?: string;
  onBlur?: (e: FocusEvent<HTMLInputElement>) => void;
}

/**
 * «Ajouter un code promo» → the field and «Appliquer» (PR-10): the server validates the code. A partner code shows
 * its label and percentage (the server applies it at booking); a Cardnd referral code (« 50 MAD offerts ») is taken
 * off the total shown. A usable referral code is offered first, in one tap.
 */
export function CouponBox({
  value,
  onChange,
  error,
  onError,
  applied,
  onApplied,
  kind = 'vehicle',
  offer,
  inputRef,
  name = 'coupon',
  onBlur,
}: CouponBoxProps) {
  const check = useCheckCoupon(kind);
  const t = useT(messages);
  const tc = useT(ns.common);
  const { locale, money } = useFormat();
  const [open, setOpen] = useState(false);
  const [declined, setDeclined] = useState(false);
  const stale = applied && applied.code !== normalizeCoupon(value);

  const apply = (raw = value) => {
    const code = normalizeCoupon(raw);
    onError(null);
    check.mutate(code, {
      onSuccess: (c) => {
        if (kind === 'activity' && !isReferral(c)) {
          onApplied(null);
          onError(t('coupon.referralOnly'));
          return;
        }
        onChange(c.code);
        onApplied(c);
      },
      onError: (e) => {
        onApplied(null);
        onError(e.message);
      },
    });
  };

  const showOffer = !!offer && !applied && !declined && !value && !check.isPending;
  const offerCard = showOffer && (
    <div className={styles.couponOffer} role="status">
      <span className={styles.couponOfferAmount}>−{money(offer.amountMad)}</span>
      <span className={styles.couponOfferText}>
        <b>{offer.role === 'friend' ? t('coupon.offer.friend') : t('coupon.offer.own')}</b>
        <span className="t-small t-muted">{offer.code}</span>
      </span>
      <span className={styles.couponOfferActions}>
        <Button size="sm" loading={check.isPending} onClick={() => apply(offer.code)}>
          {t('coupon.offer.use')}
        </Button>
        <button type="button" className={styles.inlineLink} onClick={() => setDeclined(true)}>
          {t('coupon.offer.later')}
        </button>
      </span>
    </div>
  );

  if (!open && !error && !applied && !value) {
    return (
      <>
        {offerCard}
        <button
          type="button"
          className={clsx('t-small', styles.couponLink)}
          aria-expanded="false"
          onClick={() => setOpen(true)}
        >
          {t('coupon.add')}
        </button>
      </>
    );
  }
  return (
    <div className={styles.mt12}>
      <TextField
        label={t('coupon.label')}
        placeholder={kind === 'activity' ? 'CDN-XXXXXX' : t('coupon.placeholder')}
        autoComplete="off"
        autoCapitalize="characters"
        autoFocus={open && !value}
        error={error}
        name={name}
        ref={inputRef}
        value={value}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (normalizeCoupon(value)) apply();
          }
        }}
        suffix={
          <Button
            size="sm"
            variant="ghost"
            className={styles.apply}
            loading={check.isPending}
            disabled={!normalizeCoupon(value) || (!!applied && !stale)}
            onClick={() => apply()}
          >
            {applied && !stale ? t('coupon.applied') : t('coupon.apply')}
          </Button>
        }
      />
      {applied && !stale && (
        <Alert tone="ok" icon="check" className={styles.mt10}>
          <b>
            {applied.code} · {couponSummary(applied, locale, money)}
          </b>{' '}
          {isReferral(applied) ? t('coupon.referralNote') : t('coupon.note')}{' '}
          <button
            type="button"
            className={styles.inlineLink}
            onClick={() => {
              onApplied(null);
              onChange('');
              setOpen(false);
            }}
          >
            {tc('remove')}
          </button>
        </Alert>
      )}
    </div>
  );
}
