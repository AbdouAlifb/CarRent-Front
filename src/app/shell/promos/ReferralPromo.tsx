import clsx from 'clsx';
import { useNavigate } from 'react-router';
import { Button } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { ReferralCouponConfig } from '@/services/domain';
import { paths } from '../../paths';
import { PromoDialog } from './PromoDialog';
import dialog from './PromoDialog.module.css';
import styles from './ReferralPromo.module.css';

interface Props {
  config: ReferralCouponConfig;
  /** A friend's code from a shared link: the dialog says the friend offers it. */
  friendCode: string | null;
  signedIn: boolean;
  onClose: () => void;
}

/**
 * Home announcement of the client referral coupon (« 50 MAD offerts », 2026-12-30): a coupon ticket that drops in,
 * a light sweep across it, then the offer in two lines. Motion is off under `prefers-reduced-motion`.
 */
export function ReferralPromo({ config, friendCode, signedIn, onClose }: Props) {
  const t = useT(ns.shell);
  const navigate = useNavigate();
  const amount = config.amountMad;
  const primary = () => {
    onClose();
    if (signedIn && !friendCode) navigate(paths.coupons);
  };
  return (
    <PromoDialog label={friendCode ? t('promo.referral.friendTitle', { amount }) : t('promo.referral.title', { amount })} onClose={onClose}>
      <div className={styles.stage} aria-hidden="true">
        <span className={clsx(styles.spark, styles.s1)} />
        <span className={clsx(styles.spark, styles.s2)} />
        <span className={clsx(styles.spark, styles.s3)} />
        <div className={styles.ticket}>
          <span className={styles.stub}>
            <b>{amount}</b>
            <small>MAD</small>
          </span>
          <span className={styles.main}>
            <span className={styles.brand}>Cardnd</span>
            <span className={styles.code}>{friendCode ?? 'CDN-••••••'}</span>
          </span>
          <span className={styles.shine} />
        </div>
      </div>
      <h2 className={clsx('t-display', dialog.title, styles.title)}>
        {friendCode ? t('promo.referral.friendTitle', { amount }) : t('promo.referral.title', { amount })}
      </h2>
      <p className={clsx(dialog.text, styles.text)}>
        {friendCode ? t('promo.referral.friendText', { amount }) : t('promo.referral.text', { amount })}
      </p>
      <div className={clsx(dialog.actions, styles.actions)}>
        <Button block onClick={primary}>
          {signedIn && !friendCode ? t('promo.referral.mine') : t('promo.referral.book')}
        </Button>
        <Button block variant="ghost" onClick={onClose}>
          {t('promo.referral.later')}
        </Button>
      </div>
      <p className={clsx(dialog.fine, styles.fine)}>
        {t('promo.referral.fine', { min: config.minRentalSubtotalMad, months: config.validityMonths })}
      </p>
    </PromoDialog>
  );
}
