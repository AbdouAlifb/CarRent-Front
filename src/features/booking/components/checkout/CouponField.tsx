import clsx from 'clsx';
import { useState } from 'react';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { Alert, Button, TextField } from '@/design-system';
import type { CouponCheck } from '@/services/domain';
import { useCheckCoupon } from '@/services/queries';
import type { CheckoutValues } from './checkoutForm';
import { couponSummary, normalizeCoupon } from './coupon';
import styles from './PaymentSection.module.css';

interface Props {
  form: UseFormReturn<CheckoutValues>;
  applied: CouponCheck | null;
  onApplied: (c: CouponCheck | null) => void;
}

/**
 * «Ajouter un code promo» → the field and «Appliquer» (PR-10): the server validates the code and its label and
 * percentage are shown, or its refusal in French. The discount itself is applied by the server at booking.
 */
export function CouponField({ form, applied, onApplied }: Props) {
  const {
    register,
    control,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = form;
  const value = useWatch({ control, name: 'coupon' });
  const check = useCheckCoupon();
  const [open, setOpen] = useState(false);
  const error = errors.coupon?.message;
  const stale = applied && applied.code !== normalizeCoupon(value);

  const apply = () => {
    const code = normalizeCoupon(value);
    clearErrors('coupon');
    check.mutate(code, {
      onSuccess: (c) => {
        setValue('coupon', c.code);
        onApplied(c);
      },
      onError: (e) => {
        onApplied(null);
        setError('coupon', { message: e.message });
      },
    });
  };

  if (!open && !error && !applied && !value) {
    return (
      <button
        type="button"
        className={clsx('t-small', styles.couponLink)}
        aria-expanded="false"
        onClick={() => setOpen(true)}
      >
        Ajouter un code promo
      </button>
    );
  }
  const field = register('coupon');
  return (
    <div className={styles.mt12}>
      <TextField
        label="Code promo"
        placeholder="Ex. BIENVENUE10"
        autoComplete="off"
        autoCapitalize="characters"
        autoFocus={open && !value}
        error={error}
        {...field}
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
            onClick={apply}
          >
            {applied && !stale ? 'Appliqué' : 'Appliquer'}
          </Button>
        }
      />
      {applied && !stale && (
        <Alert tone="ok" icon="check" className={styles.mt10}>
          <b>
            {applied.code} · {couponSummary(applied)}
          </b>{' '}
          La remise est calculée par Cardnd sur le total de la location : le montant exact s’affiche à la
          pré-autorisation.{' '}
          <button
            type="button"
            className={styles.inlineLink}
            onClick={() => {
              onApplied(null);
              setValue('coupon', '');
              setOpen(false);
            }}
          >
            Retirer
          </button>
        </Alert>
      )}
    </div>
  );
}
