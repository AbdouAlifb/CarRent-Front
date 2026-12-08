import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useFormat } from '@/app/state/preferences';
import { Seo } from '@/components/seo/Seo';
import { Alert, Button, EmptyState, OptionCard, Segmented, Skeleton, Toggle } from '@/design-system';
import { useT } from '@/i18n';
import type { AgencyPayInterval, AgencyPayView } from '@/services/domain';
import { payErrorCode } from '@/services/http/mappers/agencyPay';
import { useAgencyPayCheckout, useAgencyPayDemand, useAgencyPayPortal, useAgencyPayResend, useAgencyPayView } from '@/services/queries';
import { messages } from '../i18n';
import {
  hasBookingsSwitch,
  initialChoice,
  intervalFor,
  isAllowedRedirect,
  optionExtra,
  payMode,
  planFamilies,
  planOf,
  trialNote,
  type PayChoice,
} from '../logic';
import styles from './AgencyPayPage.module.css';

/** Server codes of a failed checkout / portal call → the catalogue key shown. */
const ACTION_ERROR: Record<string, 'error.alreadySubscribed' | 'error.notConfigured' | 'error.tooMany' | 'error.invalid.title' | 'error.expired.title'> = {
  ALREADY_SUBSCRIBED: 'error.alreadySubscribed',
  BILLING_NOT_CONFIGURED: 'error.notConfigured',
  TOO_MANY_REQUESTS: 'error.tooMany',
  INVALID_LINK: 'error.invalid.title',
  LINK_EXPIRED: 'error.expired.title',
};

/**
 * Agency subscription pay page (agency pack 9.2, D18): `/agence/abonnement?t=<token>`, opened from the pay link the
 * backend e-mails (trial ending, read-only, failed payment…). No session: the signed token is the credential.
 * The agency picks its plan (+ the Cardnd bookings option) and interval, then pays on Stripe Checkout; a failing
 * Stripe subscription updates its card on the Stripe portal. Stripe returns to `/agence/abonnement/merci`.
 */
export default function AgencyPayPage() {
  const t = useT(messages);
  const [params] = useSearchParams();
  const token = params.get('t') ?? '';
  const canceled = params.get('canceled') === '1';
  const view = useAgencyPayView(token);

  return (
    <div className={`l-wrap m-page ${styles.page}`}>
      <Seo title={t('seoTitle')} description={t('seoDescription')} noindex />
      {!token ? (
        <LinkError kind="invalid" token="" />
      ) : view.isPending ? (
        <div className={styles.card} aria-busy="true">
          <Skeleton height={34} width="70%" />
          <Skeleton height={18} width="40%" />
          <Skeleton height={140} radius={16} />
          <Skeleton height={52} radius={26} />
        </div>
      ) : view.isError ? (
        <LinkError
          kind={payErrorCode(view.error) === 'LINK_EXPIRED' ? 'expired' : payErrorCode(view.error) === 'INVALID_LINK' ? 'invalid' : 'generic'}
          token={token}
          onRetry={() => view.refetch()}
        />
      ) : (
        <PayContent view={view.data} token={token} canceled={canceled} />
      )}
    </div>
  );
}

function LinkError({ kind, token, onRetry }: { kind: 'invalid' | 'expired' | 'generic'; token: string; onRetry?: () => void }) {
  const t = useT(messages);
  const resend = useAgencyPayResend();
  if (kind === 'generic') {
    return (
      <EmptyState icon="alert" title={t('error.generic.title')} actions={<Button onClick={onRetry}>{t('error.retry')}</Button>}>
        {t('error.generic.body')}
      </EmptyState>
    );
  }
  if (kind === 'invalid') {
    return (
      <EmptyState icon="lock" title={t('error.invalid.title')}>
        {t('error.invalid.body')}
      </EmptyState>
    );
  }
  return (
    <EmptyState
      icon="mail"
      title={t('error.expired.title')}
      actions={
        resend.isSuccess ? null : (
          <Button variant="primary" loading={resend.isPending} onClick={() => resend.mutate(token)}>
            {t('error.expired.cta')}
          </Button>
        )
      }
    >
      <p>{t('error.expired.body')}</p>
      {resend.isSuccess && (
        <Alert tone="ok" className={styles.gap}>
          {t('error.expired.sent', { email: resend.data })}
        </Alert>
      )}
      {resend.isError && (
        <Alert tone="error" className={styles.gap}>
          {payErrorCode(resend.error) === 'TOO_MANY_REQUESTS' ? t('error.tooMany') : resend.error.message}
        </Alert>
      )}
    </EmptyState>
  );
}

function StatusLine({ view }: { view: AgencyPayView }) {
  const t = useT(messages);
  const f = useFormat();
  if (view.status === 'trialing' && view.trialDaysLeft > 0 && view.trialEndsAt) {
    return <p className={styles.status}>{t('status.trial', { count: view.trialDaysLeft, date: f.date(view.trialEndsAt) })}</p>;
  }
  if (view.access === 'read_only' && view.readOnlyEndsAt) {
    return <Alert tone="warn">{t('status.readOnly', { date: f.date(view.readOnlyEndsAt) })}</Alert>;
  }
  if (view.access === 'locked' && view.status !== 'none') return <Alert tone="warn">{t('status.locked')}</Alert>;
  if (view.status === 'past_due' || view.status === 'grace') return <Alert tone="warn">{t('status.pastDue')}</Alert>;
  if (view.status === 'canceled') return <Alert tone="warn">{t('status.canceled')}</Alert>;
  if (view.status === 'expired' || (view.status === 'trialing' && view.trialDaysLeft <= 0)) {
    return <p className={styles.status}>{t('status.trialEnded')}</p>;
  }
  return null;
}

function PayContent({ view, token, canceled }: { view: AgencyPayView; token: string; canceled: boolean }) {
  const t = useT(messages);
  const f = useFormat();
  const families = useMemo(() => planFamilies(view.plans), [view.plans]);
  const [choice, setChoice] = useState<PayChoice | null>(() => initialChoice(view));
  const checkout = useAgencyPayCheckout();
  const portal = useAgencyPayPortal();
  // Agency pack 10.2: fetched only once the link is valid (the figure belongs to a working pay page).
  const { data: demand } = useAgencyPayDemand(token);
  const mode = payMode(view);

  const go = (url: string) => {
    if (isAllowedRedirect(url, window.location.origin)) window.location.assign(url);
  };
  const actionError = (e: unknown, fallback: string) => {
    const key = ACTION_ERROR[payErrorCode(e)];
    return key ? t(key) : fallback;
  };

  const family = families.find((x) => x.key === choice?.family) ?? families[0];
  const plan = family && choice ? planOf(family, choice.bookings) : null;
  const interval: AgencyPayInterval = choice?.interval ?? 'month';
  const price = plan ? plan.prices[interval] : null;
  // A catalogue plan with no Stripe price on any interval cannot be bought online.
  const sellable = !!plan && plan.intervals.length > 0;
  const extra = family ? optionExtra(family, interval) : null;
  const note = trialNote(view, plan?.key);
  const intervals = (plan?.intervals.length ? plan.intervals : (['month'] as AgencyPayInterval[])).map((value) => ({
    value,
    label: t(`interval.${value}`),
  }));

  const update = (next: Partial<PayChoice>) => {
    if (!choice) return;
    const merged = { ...choice, ...next };
    const fam = families.find((x) => x.key === merged.family);
    const p = fam ? planOf(fam, merged.bookings) : null;
    setChoice({ ...merged, bookings: !!fam && hasBookingsSwitch(fam) ? merged.bookings : !!p?.key.endsWith('_resa'), interval: intervalFor(p, merged.interval) });
  };

  return (
    <div className={styles.card}>
      <header className={styles.head}>
        <h1 className="t-h2">{t.rich('title', { agency: view.agencyName, name: (c) => <span className={styles.name}>{c}</span> })}</h1>
        {view.agencyCity && <p className="t-muted">{t('city', { city: view.agencyCity })}</p>}
        {/* Agency pack 10.2: the city's demand, only when the server shows it (hidden otherwise: nothing here). */}
        {demand && demand.show && demand.bucket ? (
          <p className={styles.demand} data-testid="agency-pay-demand">{t('demand.line', { count: demand.bucket, city: demand.city || '' })}</p>
        ) : null}
      </header>
      <StatusLine view={view} />
      {canceled && <Alert tone="warn">{t('canceled')}</Alert>}

      {mode === 'card' && (
        <section className={styles.section}>
          <p className={styles.lead}>{t('card.title')}</p>
          <Button variant="primary" block loading={portal.isPending} onClick={() => portal.mutate(token, { onSuccess: go })}>
            {t('card.cta')}
          </Button>
          {portal.isError && <Alert tone="error">{actionError(portal.error, t('error.checkout'))}</Alert>}
        </section>
      )}

      {mode === 'done' && (
        <section className={styles.section}>
          <Alert tone="ok">{t('done.title')}</Alert>
          {view.currentPeriodEnd && <p className="t-muted">{t('done.period', { date: f.date(view.currentPeriodEnd) })}</p>}
          <p className="t-muted">{t('done.next')}</p>
        </section>
      )}

      {(mode === 'pay' || mode === 'renew') && !family && (
        <EmptyState icon="info" title={t('empty.title')}>
          {t('empty.body')}
        </EmptyState>
      )}

      {(mode === 'pay' || mode === 'renew') && family && choice && (
        <section className={styles.section}>
          {mode === 'renew' && view.currentPeriodEnd && <p className={styles.lead}>{t('renew.title', { date: f.date(view.currentPeriodEnd) })}</p>}
          <h2 className="t-h3">{t('plans.title')}</h2>
          <div role="radiogroup" aria-label={t('plans.group')} className={styles.plans}>
            {families.map((fam) => {
              const p = planOf(fam, fam.key === choice.family ? choice.bookings : false);
              if (!p) return null;
              return (
                <OptionCard key={fam.key} selected={fam.key === choice.family} onClick={() => update({ family: fam.key })}>
                  <span className={styles.planName}>{(fam.base ?? p).name}</span>
                  {(fam.base ?? p).description && <span className={styles.planDesc}>{(fam.base ?? p).description}</span>}
                </OptionCard>
              );
            })}
          </div>

          {hasBookingsSwitch(family) && (
            <div className={styles.option}>
              <div className={styles.optionText}>
                <span className={styles.optionTitle}>{t('bookings.title')}</span>
                {extra !== null && <span className={styles.optionExtra}>{t(`bookings.extra.${interval}`, { amount: f.money(extra) })}</span>}
                <span className="t-small t-muted">{t('bookings.hint')}</span>
              </div>
              <Toggle checked={choice.bookings} onChange={(bookings) => update({ bookings })} label={t('bookings.title')} />
            </div>
          )}

          {intervals.length > 1 && (
            <Segmented label={t('interval.label')} options={intervals} value={interval} onChange={(value) => update({ interval: value })} />
          )}

          {plan && plan.features.length > 0 && (
            <ul className={styles.features}>
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          )}

          <p className={styles.price}>{typeof price === 'number' ? t(`price.${interval}`, { amount: f.money(price) }) : t('price.none')}</p>
          {!sellable && <Alert tone="warn">{t('empty.body')}</Alert>}
          {sellable && note === 'kept' && view.trialEndsAt && <p className="t-small t-muted">{t('trial.kept', { date: f.date(view.trialEndsAt) })}</p>}
          {sellable && note === 'endsNow' && <p className="t-small t-muted">{t('trial.endsNow')}</p>}

          <Button
            variant="primary"
            block
            loading={checkout.isPending}
            disabled={!sellable}
            onClick={() => plan && sellable && checkout.mutate({ token, planKey: plan.key, interval }, { onSuccess: go })}
          >
            {mode === 'renew' ? t('renew.cta') : t('pay.cta')}
          </Button>
          {checkout.isError && <Alert tone="error">{actionError(checkout.error, t('error.checkout'))}</Alert>}
          <p className={`t-small t-muted ${styles.secure}`}>{t('secure')}</p>
        </section>
      )}
    </div>
  );
}
