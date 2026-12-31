import clsx from 'clsx';
import { useNavigate } from 'react-router';
import { Button } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { ReferralCouponConfig } from '@/services/domain';
import { paths } from '../../paths';
import { PromoDialog } from './PromoDialog';
import type { ReferralVariant } from './promoRules';
import dialog from './PromoDialog.module.css';
import styles from './ReferralPromo.module.css';

interface Props {
  config: ReferralCouponConfig;
  /** Which announcement (`referralVariant`): new client, friend's link, or invite friends. */
  variant: ReferralVariant;
  onClose: () => void;
}

/**
 * Home announcement of the client coupons (« 50 MAD offerts », v1.1 2026-12-31): a coupon ticket that drops in, a
 * light sweep across it, then the offer in two lines. Three variants: a new client or visitor (50 MAD off the first
 * booking), a friend's link (the friend offers it), a client who booked (invite friends, « Voir mon code »). Motion is
 * off under `prefers-reduced-motion`.
 */
export function ReferralPromo({ config, variant, onClose }: Props) {
  const t = useT(ns.shell);
  const navigate = useNavigate();
  const amount = config.amountMad;
  const invite = variant.kind === 'invite';
  const title =
    variant.kind === 'friend'
      ? t('promo.friend.title', { amount })
      : invite
        ? t('promo.invite.title')
        : t('promo.welcome.title', { amount });
  const text =
    variant.kind === 'friend'
      ? t('promo.friend.text')
      : invite
        ? t('promo.invite.text', { amount })
        : t('promo.welcome.text', { amount });
  const primary = () => {
    onClose();
    if (invite) navigate(paths.coupons);
  };
  const min = config.minRentalSubtotalMad;
  return (
    <PromoDialog label={title} onClose={onClose}>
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
            {/* The welcome offer has no code to remember (CDN-BIENVENUE is internal): show a word instead. */}
            {variant.kind === 'welcome' ? (
              <span className={styles.code}>{t('promo.welcome.ticket')}</span>
            ) : (
              <span className={clsx(styles.code, variant.code.length > 10 && styles.codeLong)}>{variant.code}</span>
            )}
          </span>
          <span className={styles.shine} />
        </div>
      </div>
      <h2 className={clsx('t-display', dialog.title, styles.title)}>{title}</h2>
      <p className={clsx(dialog.text, styles.text)}>{text}</p>
      <div className={clsx(dialog.actions, styles.actions)}>
        <Button block onClick={primary}>
          {invite ? t('promo.invite.mine') : t('promo.welcome.book')}
        </Button>
        <Button block variant="ghost" onClick={onClose}>
          {t('promo.referral.later')}
        </Button>
      </div>
      {!invite && (
        <p className={clsx(dialog.fine, styles.fine)}>
          {min > 0 ? t('promo.welcome.fine', { min }) : t('promo.welcome.fineNoMin')}
        </p>
      )}
    </PromoDialog>
  );
}
