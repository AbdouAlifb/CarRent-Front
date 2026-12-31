import clsx from 'clsx';
import { useEffect, useRef, useState, type FocusEvent, type Ref } from 'react';
import { useFormat } from '@/app/state/preferences';
import { Alert, Button, TextField } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { BestCoupon, CouponCheck, ReferralRole } from '@/services/domain';
import { useCheckCoupon } from '@/services/queries';
import { messages } from '../../i18n';
import { couponSummary, fromOffer, isReferral, normalizeCoupon } from './coupon';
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
  /**
   * The Cardnd code `/best` gave (v1.1: the welcome offer, or the client's reward code). It is APPLIED when it
   * arrives (once per code, never over a code the client typed); « Retirer » removes it, « Utiliser … » puts it back.
   */
  offer?: BestCoupon | null;
  /**
   * The amount shown for an applied Cardnd code. `undefined`: the code's own amount (experiences). A number: the
   * server's figure (vehicles: the quote's, may be under 50). `null` or 0: not known yet / not taken off (hidden).
   */
  appliedAmountMad?: number | null;
  /** The amount in « Utiliser … (−X) » (vehicles: the last quote's figure for that code); default the offer's. */
  offerAmountMad?: number;
  inputRef?: Ref<HTMLInputElement>;
  name?: string;
  onBlur?: (e: FocusEvent<HTMLInputElement>) => void;
}

/**
 * The checkout's coupon. A Cardnd code from `/best` is applied by default (« 50 MAD offerts », v1.1) and reads as
 * one line: « Offre de bienvenue −X MAD · Retirer ». «Ajouter un code promo» opens the field and «Appliquer» (PR-10):
 * the server validates the code. A partner code shows its label and percentage (the server applies it at booking).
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
  appliedAmountMad,
  offerAmountMad,
  inputRef,
  name = 'coupon',
  onBlur,
}: CouponBoxProps) {
  const check = useCheckCoupon(kind);
  const t = useT(messages);
  const tc = useT(ns.common);
  const tl = useT(ns.labels);
  const { locale, money } = useFormat();
  const [open, setOpen] = useState(false);
  const stale = applied && applied.code !== normalizeCoupon(value);

  const takeOffer = (o: BestCoupon) => {
    onError(null);
    onChange(normalizeCoupon(o.code));
    onApplied(fromOffer(o));
  };

  // v1.1 pre-apply: once per offered code, and never over a code the client already typed or applied.
  const offered = useRef('');
  const offerCode = offer ? normalizeCoupon(offer.code) : '';
  useEffect(() => {
    if (!offer || offered.current === offerCode) return;
    offered.current = offerCode;
    if (applied || normalizeCoupon(value)) return;
    takeOffer(offer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per offered code
  }, [offerCode]);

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

  const remove = () => {
    onApplied(null);
    onChange('');
    onError(null);
    setOpen(false);
  };

  const label = (role: ReferralRole | undefined) =>
    role === 'welcome' ? tl('line.couponWelcome') : role === 'reward' ? tl('line.couponReward') : tl('line.coupon');
  const errorText = error && (
    <p role="alert" className={clsx('t-small', styles.couponError)}>
      {error}
    </p>
  );

  // A Cardnd code is applied: one line, the server's amount, « Retirer ».
  if (isReferral(applied) && !stale) {
    const amount = appliedAmountMad === undefined ? (applied.amountMad ?? 0) : appliedAmountMad;
    return (
      <>
        <div className={styles.couponOffer} role="status">
          {amount ? <span className={styles.couponOfferAmount}>−{money(amount)}</span> : null}
          <span className={styles.couponOfferText}>
            <b>{label(applied.role)}</b>
            {applied.role !== 'welcome' && <span className="t-small t-muted">{applied.code}</span>}
          </span>
          <span className={styles.couponOfferActions}>
            <button type="button" className={styles.inlineLink} onClick={remove}>
              {tc('remove')}
            </button>
          </span>
        </div>
        {errorText}
      </>
    );
  }

  const offerAmount = money(offerAmountMad ?? offer?.amountMad ?? 0);
  const offerLink = offer && !normalizeCoupon(value) && !error && (
    <button type="button" className={clsx('t-small', styles.couponLink)} onClick={() => takeOffer(offer)}>
      {offer.role === 'welcome'
        ? t('coupon.use.welcome', { amount: offerAmount })
        : t('coupon.use.mine', { amount: offerAmount })}
    </button>
  );

  if (!open && !applied && !normalizeCoupon(value)) {
    return (
      <>
        {offerLink}
        {errorText}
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
      {offerLink}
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
            {applied.role === 'welcome' ? label(applied.role) : applied.code} · {couponSummary(applied, locale, money)}
          </b>{' '}
          {t('coupon.note')}{' '}
          <button type="button" className={styles.inlineLink} onClick={remove}>
            {tc('remove')}
          </button>
        </Alert>
      )}
    </div>
  );
}
