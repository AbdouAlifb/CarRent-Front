import { useWatch, type UseFormReturn } from 'react-hook-form';
import type { BestCoupon, CouponCheck } from '@/services/domain';
import type { CheckoutValues } from './checkoutForm';
import { CouponBox } from './CouponBox';

interface Props {
  form: UseFormReturn<CheckoutValues>;
  applied: CouponCheck | null;
  onApplied: (c: CouponCheck | null) => void;
  /** A referral code to offer in one tap (« 50 MAD offerts »). */
  offer?: BestCoupon | null;
}

/** The vehicle checkout's coupon (react-hook-form field `coupon`) on top of `CouponBox`. */
export function CouponField({ form, applied, onApplied, offer }: Props) {
  const {
    register,
    control,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = form;
  const value = useWatch({ control, name: 'coupon' }) ?? '';
  const { ref, name, onBlur } = register('coupon');
  return (
    <CouponBox
      value={value}
      onChange={(v) => setValue('coupon', v, { shouldDirty: true })}
      error={errors.coupon?.message}
      onError={(m) => (m ? setError('coupon', { message: m }) : clearErrors('coupon'))}
      applied={applied}
      onApplied={onApplied}
      offer={offer}
      inputRef={ref}
      name={name}
      onBlur={(e) => void onBlur(e)}
      kind="vehicle"
    />
  );
}
