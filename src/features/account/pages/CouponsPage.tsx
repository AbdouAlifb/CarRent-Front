import clsx from 'clsx';
import { paths } from '@/app/paths';
import { SignInGate } from '@/components/layout/SignInGate';
import { Seo } from '@/components/seo/Seo';
import { Button, ButtonLink, EmptyState, Icon, Pill, Skeleton, useToast, type PillTone } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { ClientCoupon, MyCoupons } from '@/services/domain';
import { useMyCoupons, useSession } from '@/services/queries';
import { copyCode, couponDate, isLive, shareCoupon, shareText, sortCoupons } from '../components/coupons/share';
import { PageHeader } from '../components/shared/PageHeader';
import { messages } from '../i18n';
import styles from './CouponsPage.module.css';

const TONE: Record<ClientCoupon['state'], PillTone> = {
  active: 'lime',
  available: 'lime',
  used: 'sand',
  expired: 'sand',
  void: 'warn',
};

/**
 * « Mes coupons » (client coupons v1.1, 2026-12-31): the welcome offer while the client has not booked yet (applied
 * automatically at checkout), the reward codes earned by friends' bookings (to use) and the share code (to send).
 */
export default function CouponsPage() {
  const t = useT(messages);
  const tc = useT(ns.common);
  const session = useSession();
  const signedIn = !!session.data;
  const mine = useMyCoupons(signedIn);
  const data = mine.data;
  const list = data ? sortCoupons(data.coupons) : [];
  const welcome = !!data?.enabled && !!data.welcome.eligible;

  return (
    <div className="l-wrap m-page">
      <Seo title={t('coupons.seoTitle')} description={t('coupons.seoDescription')} path={paths.coupons} noindex />
      <PageHeader lead={t('coupons.lead')} accent={t('coupons.accent')} />
      {session.isPending || (signedIn && mine.isPending) ? (
        <div className={styles.list} aria-busy="true" aria-label={t('coupons.loading')}>
          <Skeleton height={150} radius={16} />
          <Skeleton height={150} radius={16} />
        </div>
      ) : !signedIn ? (
        <SignInGate icon="ticket" title={t('coupons.gate.title')}>
          {t('coupons.gate.text')}
        </SignInGate>
      ) : mine.isError || !data ? (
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
      ) : !data.enabled && list.length === 0 ? (
        <EmptyState icon="ticket" title={t('coupons.off.title')}>
          {t('coupons.off.text')}
        </EmptyState>
      ) : !welcome && list.length === 0 ? (
        <EmptyState
          icon="ticket"
          title={t('coupons.empty.title')}
          actions={
            <ButtonLink size="sm" to={paths.results}>
              {t('coupons.empty.action')}
            </ButtonLink>
          }
        >
          {t('coupons.empty.text')}
        </EmptyState>
      ) : (
        <ul className={styles.list}>
          {welcome && <WelcomeCard data={data} />}
          {list.map((c, i) =>
            c.kind === 'reward' ? (
              <RewardCard key={c.id} coupon={c} index={i + (welcome ? 1 : 0)} />
            ) : (
              <ShareCard key={c.id} coupon={c} index={i + (welcome ? 1 : 0)} />
            ),
          )}
        </ul>
      )}
    </div>
  );
}

function Stub({ amount }: { amount: number }) {
  return (
    <div className={styles.amount}>
      <b>{amount}</b>
      <span>MAD</span>
    </div>
  );
}

function WelcomeCard({ data }: { data: MyCoupons }) {
  const t = useT(messages);
  const amount = data.welcome.amountMad;
  const min = data.minRentalSubtotalMad;
  return (
    <li className={styles.ticket} data-coupon="welcome">
      <Stub amount={amount} />
      <div className={styles.body}>
        <b className={styles.title}>{t('coupons.welcome.title', { amount })}</b>
        <span className="t-small t-muted">
          {min > 0 ? t('coupons.welcome.text', { min }) : t('coupons.welcome.textNoMin')}
        </span>
      </div>
    </li>
  );
}

function Code({ code }: { code: string }) {
  const t = useT(messages);
  return (
    <code className={styles.code} aria-label={t('coupons.codeLabel', { code: code.split('').join(' ') })}>
      {code}
    </code>
  );
}

function RewardCard({ coupon: c, index }: { coupon: ClientCoupon; index: number }) {
  const t = useT(messages);
  const live = isLive(c);
  const date = couponDate(c.expiresAt);
  return (
    <li className={clsx(styles.ticket, !live && styles.dim)} style={{ ['--i' as string]: index }} data-coupon="reward">
      <Stub amount={c.amountMad} />
      <div className={styles.body}>
        <div className={styles.row}>
          <b className={styles.title}>{t('coupons.reward.title', { amount: c.amountMad })}</b>
          <Pill tone={TONE[c.state]}>{t(`coupons.state.${c.state === 'active' ? 'available' : c.state}`)}</Pill>
        </div>
        <Code code={c.code} />
        <span className="t-small t-muted">
          {c.state === 'expired' ? t('coupons.expiredOn', { date }) : t('coupons.validUntil', { date })}
        </span>
        {live && <span className="t-small">{t('coupons.reward.note')}</span>}
      </div>
    </li>
  );
}

function ShareCard({ coupon: c, index }: { coupon: ClientCoupon; index: number }) {
  const t = useT(messages);
  const toast = useToast();
  const live = isLive(c) && c.shareable;

  const share = async () => {
    const text = shareText((p) => t('coupons.shareText', p), c);
    const r = await shareCoupon(text, c.shareUrl);
    if (r === 'whatsapp') toast.show(t('coupons.whatsappOpened'));
  };
  const copy = async () => toast.show((await copyCode(c.code)) ? t('coupons.copied') : t('coupons.copyFailed'));

  return (
    <li className={clsx(styles.ticket, !live && styles.dim)} style={{ ['--i' as string]: index }} data-coupon="share">
      <Stub amount={c.amountMad} />
      <div className={styles.body}>
        <div className={styles.row}>
          <b className={styles.title}>{t('coupons.shareCard.title')}</b>
          {!live && <Pill tone={TONE[c.state]}>{t(`coupons.state.${c.state === 'expired' ? 'expired' : 'void'}`)}</Pill>}
        </div>
        <Code code={c.code} />
        {live ? (
          <span className="t-small t-muted">{t('coupons.shareCard.text', { amount: c.amountMad })}</span>
        ) : (
          c.state === 'expired' && (
            <span className="t-small t-muted">
              {t('coupons.expiredOn', { date: couponDate(c.expiresAt) })}
            </span>
          )
        )}
        {c.friendsCount > 0 && <span className="t-small">{t('coupons.friends', { count: c.friendsCount })}</span>}
        {live && (
          <div className={styles.actions}>
            <Button size="sm" onClick={() => void share()}>
              <Icon name="share" size={16} strokeWidth={2} /> {t('coupons.share')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void copy()}>
              {t('coupons.copy')}
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}
