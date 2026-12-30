import clsx from 'clsx';
import { paths } from '@/app/paths';
import { useFormat } from '@/app/state/preferences';
import { SignInGate } from '@/components/layout/SignInGate';
import { Seo } from '@/components/seo/Seo';
import { Button, ButtonLink, EmptyState, Icon, Pill, Skeleton, useToast, type PillTone } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { ClientCoupon } from '@/services/domain';
import { useMyCoupons, useSession } from '@/services/queries';
import { copyCode, shareCoupon, shareText, sortCoupons } from '../components/coupons/share';
import { PageHeader } from '../components/shared/PageHeader';
import { messages } from '../i18n';
import styles from './CouponsPage.module.css';

const TONE: Record<ClientCoupon['state'], PillTone> = { available: 'lime', used: 'sand', expired: 'sand', void: 'warn' };

/** « Mes coupons » (client referral coupon, 2026-12-30): the client's 50 MAD codes, to use or share. */
export default function CouponsPage() {
  const t = useT(messages);
  const tc = useT(ns.common);
  const session = useSession();
  const signedIn = !!session.data;
  const mine = useMyCoupons(signedIn);
  const list = mine.data ? sortCoupons(mine.data.coupons) : [];

  return (
    <div className="l-wrap m-page">
      <Seo title={t('coupons.seoTitle')} description={t('coupons.seoDescription')} path={paths.coupons} noindex />
      <PageHeader lead={t('coupons.lead')} accent={t('coupons.accent')} />
      {session.isPending || (signedIn && mine.isPending) ? (
        <div className={styles.layout} aria-busy="true" aria-label={t('coupons.loading')}>
          <Skeleton height={190} radius={16} />
          <Skeleton height={190} radius={16} />
        </div>
      ) : !signedIn ? (
        <SignInGate icon="ticket" title={t('coupons.gate.title')}>
          {t('coupons.gate.text')}
        </SignInGate>
      ) : mine.isError || !mine.data ? (
        <EmptyState
          icon="alert"
          title={t('coupons.error')}
          actions={
            <Button size="sm" onClick={() => void mine.refetch()}>
              {tc('retry')}
            </Button>
          }
        >
          {t('checkConnection')}
        </EmptyState>
      ) : !mine.data.enabled && list.length === 0 ? (
        <EmptyState icon="ticket" title={t('coupons.off.title')}>
          {t('coupons.off.text')}
        </EmptyState>
      ) : (
        <div className={styles.layout}>
          <HowItWorks amount={mine.data.amountMad} min={mine.data.minRentalSubtotalMad} />
          {list.length === 0 ? (
            <EmptyState
              icon="ticket"
              title={t('coupons.empty.title')}
              actions={
                <ButtonLink size="sm" to={paths.results}>
                  {t('coupons.empty.action')}
                </ButtonLink>
              }
            >
              {t('coupons.empty.text', { amount: mine.data.amountMad })}
            </EmptyState>
          ) : (
            <ul className={styles.list}>
              {list.map((c, i) => (
                <CouponCard key={c.id} coupon={c} index={i} />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function HowItWorks({ amount, min }: { amount: number; min: number }) {
  const t = useT(messages);
  const steps = [
    { icon: 'car' as const, text: t('coupons.how.book') },
    { icon: 'ticket' as const, text: t('coupons.how.get', { amount }) },
    { icon: 'share' as const, text: t('coupons.how.share', { amount }) },
  ];
  return (
    <section className={styles.how} aria-labelledby="coupons-how">
      <h2 id="coupons-how" className={styles.howTitle}>
        {t('coupons.how.title')}
      </h2>
      <ol className={styles.steps}>
        {steps.map((s) => (
          <li key={s.icon}>
            <span className={styles.stepIcon}>
              <Icon name={s.icon} size={18} strokeWidth={2} />
            </span>
            {s.text}
          </li>
        ))}
      </ol>
      {min > 0 && <p className="t-small t-muted">{t('coupons.how.min', { min })}</p>}
    </section>
  );
}

function CouponCard({ coupon: c, index }: { coupon: ClientCoupon; index: number }) {
  const t = useT(messages);
  const f = useFormat();
  const toast = useToast();
  const live = c.state === 'available';
  const status =
    c.state === 'available' && c.ownerUsed ? t('coupons.state.sharedOnly') : t(`coupons.state.${c.state}`);

  const share = async () => {
    const text = shareText((p) => t('coupons.shareText', p), c);
    const r = await shareCoupon(text, c.shareUrl);
    if (r === 'whatsapp') toast.show(t('coupons.whatsappOpened'));
  };
  const copy = async () => toast.show((await copyCode(c.code)) ? t('coupons.copied') : t('coupons.copyFailed'));

  return (
    <li className={clsx(styles.ticket, !live && styles.dim)} style={{ ['--i' as string]: index }}>
      <div className={styles.amount}>
        <b>{c.amountMad}</b>
        <span>MAD</span>
      </div>
      <div className={styles.body}>
        <div className={styles.row}>
          <Pill tone={TONE[c.state]}>{status}</Pill>
          {c.friendsCount > 0 && (
            <span className="t-small t-muted">{t('coupons.friends', { count: c.friendsCount })}</span>
          )}
        </div>
        <code className={styles.code} aria-label={t('coupons.codeLabel', { code: c.code.split('').join(' ') })}>
          {c.code}
        </code>
        <span className="t-small t-muted">
          {c.state === 'expired'
            ? t('coupons.expiredOn', { date: c.expiresAt ? f.date(c.expiresAt) : '' })
            : t('coupons.validUntil', { date: c.expiresAt ? f.date(c.expiresAt) : '' })}
        </span>
        {live && (
          <div className={styles.actions}>
            {c.shareable && (
              <Button size="sm" onClick={() => void share()}>
                <Icon name="share" size={16} strokeWidth={2} /> {t('coupons.share')}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => void copy()}>
              {t('coupons.copy')}
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}
