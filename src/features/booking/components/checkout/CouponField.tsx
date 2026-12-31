import { useWatch, type UseFormReturn } from 'react-hook-form';
import type { BestCoupon, CouponCheck } from '@/services/domain';
import type { CheckoutValues } from './checkoutForm';
import { CouponBox } from './CouponBox';

interface Props {
  form: UseFormReturn<CheckoutValues>;
  applied: CouponCheck | null;
  onApplied: (c: CouponCheck | null) => void;
  /** The Cardnd code to pre-apply (« 50 MAD offerts », v1.1). */
  offer?: BestCoupon | null;
  /** The quote's amount for the applied Cardnd code (null while the quote has not confirmed it). */
  appliedAmountMad?: number | null;
  /** The last quoted amount for the offered code, for « Utiliser … (−X) ». */
  offerAmountMad?: number;
}

/** The vehicle checkout's coupon (react-hook-form field `coupon`) on top of `CouponBox`. */
export function CouponField({ form, applied, onApplied, offer, appliedAmountMad, offerAmountMad }: Props) {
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
      appliedAmountMad={appliedAmountMad}
      offerAmountMad={offerAmountMad}
      inputRef={ref}
      name={name}
      onBlur={(e) => void onBlur(e)}
      kind="vehicle"
    />
  );
}
