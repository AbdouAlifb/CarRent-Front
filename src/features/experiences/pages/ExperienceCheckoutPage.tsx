import { zodResolver } from '@hookform/resolvers/zod';
import clsx from 'clsx';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, type FieldErrors } from 'react-hook-form';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { paths, withRedirect } from '@/app/paths';
import { StickyActionBar } from '@/app/shell/StickyActionBar';
import { useFormat, usePreferences } from '@/app/state/preferences';
import { PaymentSheet, toPayError, usePaymentFlow } from '@/components/payment';
import { PriceLines } from '@/components/pricing/PriceLines';
import { Seo } from '@/components/seo/Seo';
import {
  Alert,
  Avatar,
  Button,
  ButtonLink,
  Checkbox,
  EmptyState,
  Icon,
  Pill,
  Skeleton,
  TextField,
  useToast,
} from '@/design-system';
import { ns, useT } from '@/i18n';
import type { CouponCheck, Experience, ExperiencePickupChoice, ExperienceSelection, User } from '@/services/domain';
import {
  useBestCoupon,
  useCreateExperienceBooking,
  useExperience,
  useExperienceQuote,
  useExperienceSlots,
  usePlatformConfig,
  useSession,
} from '@/services/queries';
import { promoStorage } from '@/app/shell/promos/promoRules';
import { CouponBox } from '@/features/booking/components/checkout/CouponBox';
import { isReferral, roleLabel } from '@/features/booking/components/checkout/coupon';
import {
  belowCouponMinimum,
  checkoutDefaults,
  checkoutSchema,
  detailNeeds,
  driverRange,
  payBlockers,
  pickupChosen,
  withReferralCoupon,
  toBookingInput,
  type CheckoutValues,
} from '../checkout';
import { FreeEntryBlock } from '../components/FreeEntryBlock';
import { PickupPicker } from '../components/PickupPicker';
import { ProviderDetails } from '../components/ProviderDetails';
import { messages } from '../i18n';
import {
  clampParty,
  daysFromSlots,
  defaultPack,
  detailUrl,
  partyLabel,
  readSelection,
  resolveSelection,
  resolveTime,
  type SelectionDraft,
} from '../selection';
import { useFreeEntry } from '../useFreeEntry';
import styles from './ExperienceCheckoutPage.module.css';

const FORM_ID = 'experience-checkout';
const CONTACT_FIELDS = ['firstName', 'lastName', 'email', 'phone'] as const;

/**
 * Experience checkout: recap of the URL selection (date, departure, option, party, add-ons), pickup and
 * free-entry request when the option has them, contact and the provider's questions, payment copy, terms,
 * then the shared card step (`components/payment`) on the reservation's intent.
 */
export default function ExperienceCheckoutPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const experience = useExperience(id);
  const session = useSession();
  const draft = useMemo(() => readSelection(params), [params]);
  const t = useT(messages);
  const seo = <Seo title={t('seo.checkout')} path={paths.experienceCheckout(id)} noindex />;

  if (experience.isPending || session.isPending)
    return (
      <>
        {seo}
        <CheckoutSkeleton />
      </>
    );
  const e = experience.data;
  if (!e || !draft.date) {
    return (
      <div className={clsx('l-wrap m-page', styles.state)}>
        {seo}
        <EmptyState
          icon="alert"
          title={e ? t('checkout.incomplete') : t('gone.title')}
          actions={
            <ButtonLink size="sm" to={e ? (e.path ?? paths.experience(e.id)) : paths.experiences}>
              {e ? t('checkout.chooseDate') : t('seeExperiences')}
            </ButtonLink>
          }
        >
          {e ? t('checkout.incompleteText') : (experience.error?.message ?? t('gone.text'))}
        </EmptyState>
      </div>
    );
  }
  return (
    <>
      {seo}
      <CheckoutView key={e.id} experience={e} draft={draft} date={draft.date} user={session.data ?? null} />
    </>
  );
}

interface ViewProps {
  experience: Experience;
  draft: SelectionDraft;
  date: string;
  user: User | null;
}

function CheckoutView({ experience: e, draft, date, user }: ViewProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const t = useT(messages);
  const tc = useT(ns.common);
  const tp = useT(ns.payment);
  const f = useFormat();
  const money = f.money;
  const { currency } = usePreferences();
  const here = location.pathname + location.search;

  const pack = e.packs.find((p) => p.id === draft.packId) ?? defaultPack(e);
  const party = clampParty(e, pack, {
    adults: draft.adults ?? undefined,
    children: draft.children ?? undefined,
    infants: draft.infants ?? undefined,
  });
  // The day's departures, read again here: seats move while the client fills the form.
  const slots = useExperienceSlots(e.id, date, date);
  const day = slots.data ? daysFromSlots(slots.data, date, 1, pack?.id ?? '', party.adults + party.children)[0] : undefined;
  const time = resolveTime(day, draft.time);
  const dayOpen = !slots.data || !!day?.available;
  const base = resolveSelection(e, draft, date, time);

  const [pickup, setPickup] = useState<ExperiencePickupChoice | undefined>();
  const free = useFreeEntry(base, pack, !!user);
  const sel: ExperienceSelection = {
    ...base,
    pickup: pack?.pickup ? pickup : undefined,
    grantId: free.grantId ?? undefined,
  };
  const quote = useExperienceQuote(sel, dayOpen && !!sel.packId);
  // Cardnd referral code (« 50 MAD offerts »): a fixed amount off the total shown, applied again by the server. The
  // `/best` code (welcome offer or reward, v1.1) is applied by default by `CouponBox` (the whole amount or refused).
  // The friend code of a shared link goes with it so the friend is rewarded.
  const referral = usePlatformConfig().data?.referralCoupon;
  const referralOn = referral?.enabled === true;
  const [friendCode] = useState(() => promoStorage.friendCode() ?? '');
  const best = useBestCoupon('activity', friendCode, referralOn && !!user).data;
  const [couponValue, setCouponValue] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [coupon, setCoupon] = useState<CouponCheck | null>(null);
  const tooSmall = isReferral(coupon) && belowCouponMinimum(quote.data, referral?.minRentalSubtotalMad ?? 0);
  const couponMad = isReferral(coupon) && !tooSmall ? (coupon.amountMad ?? 0) : 0;
  const q = quote.data && couponMad ? withReferralCoupon(quote.data, couponMad, roleLabel(coupon?.role)) : quote.data;
  const create = useCreateExperienceBooking();
  const [editing, setEditing] = useState(false);
  const [tried, setTried] = useState(false);

  const toast = useToast();
  const flow = usePaymentFlow({
    onPaid: (b) => {
      toast.show(t('checkout.saved'));
      navigate(paths.experienceBooked(b.id), { replace: true });
    },
  });

  const needs = detailNeeds(pack, party);
  const drivers = driverRange(pack, needs.headcount);
  // RHF reads its options on every render: the schema follows the option and the party.
  const resolver = zodResolver(checkoutSchema(e, pack, party));
  const form = useForm<CheckoutValues>({ resolver, defaultValues: checkoutDefaults(user, needs, drivers.min) });
  const { register, control, handleSubmit, formState, reset } = form;

  // Signed in meanwhile: the account fills what was not typed yet (typed values stay).
  const userId = user?.id;
  useEffect(() => {
    if (userId && user) reset(checkoutDefaults(user, needs, drivers.min), { keepDirtyValues: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per account
  }, [userId]);

  const blockers = payBlockers({
    quote: q,
    quoteLoading: quote.isFetching && quote.isPlaceholderData,
    dayOpen,
    pickupNeeded: !!pack?.pickup,
    pickupChosen: pickupChosen(pack?.pickup, pickup) && (!q?.pickup || q.pickup.covered || q.pickup.needsConfirmation),
    eligibilityBlocked: free.blocked,
  });
  const busy = create.isPending || flow.state.phase === 'creating' || flow.state.phase === 'confirming';

  const submit = handleSubmit(
    (v) => {
      setTried(true);
      if (!user) {
        navigate(withRedirect(paths.login, here));
        return;
      }
      if (blockers.length) return;
      const input = toBookingInput(sel, pack, v, currency, couponMad ? coupon?.code : undefined);
      const key = JSON.stringify(input);
      const action = flow.submit(key);
      if (action !== 'create') return;
      create.mutate(input, {
        onSuccess: (b) => flow.created(key, b),
        onError: (err) => flow.failed(toPayError(err)),
      });
    },
    (errors: FieldErrors<CheckoutValues>) => {
      setTried(true);
      // The account summary hides the contact fields: open them so the errors are visible.
      if (CONTACT_FIELDS.some((f) => errors[f])) setEditing(true);
    },
  );

  const pageError = !flow.state.sheetOpen ? flow.state.error : null;
  const total = q ? money(q.total) : null;
  const addons = e.addons.filter((a) => sel.addonIds.includes(a.id));
  const blocking = tried ? blockers.filter((b) => b !== 'quote') : blockers.filter((b) => b === 'eligibility' || b === 'day' || b === 'cutoff');
  const reservationId = flow.state.booking?.id;
  const returnUrl = reservationId ? `${window.location.origin}${paths.experienceBooked(reservationId)}` : undefined;
  const timeLabel = time ? ` · ${time}` : e.startTime ? ` · ${e.startTime}` : '';

  return (
    <div className="l-wrap m-page">
      <div className={styles.steps} aria-label={t('checkout.steps')}>
        <span className={clsx(styles.k, styles.done)}>
          <i>
            <Icon name="check" size={12} strokeWidth={3} />
          </i>
          {t('checkout.step.experience')}
        </span>
        <span className={styles.bar} />
        <span className={clsx(styles.k, styles.now)} aria-current="step">
          <i>2</i>
          {t('checkout.step.booking')}
        </span>
        <span className={styles.bar} />
        <span className={styles.k}>
          <i>3</i>
          {t('checkout.step.confirmation')}
        </span>
      </div>
      <div className={styles.head}>
        <h1 className="t-display">
          {t.rich('checkout.title', { serif: (chunks) => <span className="t-serif">{chunks}</span> })}
        </h1>
        <p className="t-lead">{t('checkout.lead')}</p>
      </div>

      <div className={styles.co}>
        <form id={FORM_ID} className={styles.main} noValidate onSubmit={(ev) => void submit(ev)}>
          <section className={styles.cs} aria-labelledby="co-exp">
            <div className={styles.csH}>
              <span className={styles.n}>1</span>
              <h2 id="co-exp" className="t-display">
                {t('checkout.experience')}
              </h2>
            </div>
            <div className={styles.recap}>
              <dl className={styles.recapGrid}>
                <div>
                  <dt className="t-mono">{t('checkout.recap.date')}</dt>
                  <dd>
                    {f.dayShort(date)}
                    {timeLabel}
                  </dd>
                </div>
                <div>
                  <dt className="t-mono">{t('checkout.recap.pack')}</dt>
                  <dd>{pack?.label}</dd>
                </div>
                <div>
                  <dt className="t-mono">{t('checkout.recap.party')}</dt>
                  <dd>{partyLabel(e, party)}</dd>
                </div>
                <div>
                  <dt className="t-mono">{t('checkout.recap.addons')}</dt>
                  <dd>{addons.length ? addons.map((a) => a.label).join(', ') : t('checkout.recap.none')}</dd>
                </div>
              </dl>
              <Link className={styles.link} to={detailUrl(e, base)}>
                {tc('edit')}
              </Link>
            </div>
            {!dayOpen && (
              <Alert tone="error" className={styles.mt}>
                {t.rich('checkout.dayGone', { b: (chunks) => <b>{chunks}</b> })}
              </Alert>
            )}
            {pack?.pickup && (
              <PickupPicker
                pickup={pack.pickup}
                value={pickup}
                onChange={setPickup}
                verdict={q?.pickup}
                missing={tried && blockers.includes('pickup')}
              />
            )}
            {pack?.eligibility && (
              <FreeEntryBlock
                pack={pack}
                party={party}
                free={free}
                signedIn={!!user}
                signInHref={withRedirect(paths.login, here)}
              />
            )}
          </section>

          <section className={styles.cs} aria-labelledby="co-contact">
            <div className={styles.csH}>
              <span className={styles.n}>2</span>
              <h2 id="co-contact" className="t-display">
                {t('checkout.contact')}
              </h2>
            </div>
            {user ? (
              <>
                {!editing ? (
                  <div className={styles.drv}>
                    <Avatar name={user.name} size={46} />
                    <div className={styles.drvText}>
                      <b>{[form.getValues('firstName'), form.getValues('lastName')].join(' ').trim() || user.name}</b>
                      <span className="t-small t-muted">
                        {form.getValues('email') || user.email}
                        {(form.getValues('phone') || user.phone) ? ` · ${form.getValues('phone') || user.phone}` : ''}
                      </span>
                    </div>
                    <button type="button" className={styles.link} onClick={() => setEditing(true)}>
                      {tc('edit')}
                    </button>
                  </div>
                ) : null}
                <div className={clsx(styles.contact, !editing && styles.hidden)}>
                  <TextField
                    label={t('checkout.field.firstName')}
                    autoComplete="given-name"
                    error={formState.errors.firstName?.message}
                    {...register('firstName')}
                  />
                  <TextField
                    label={t('checkout.field.lastName')}
                    autoComplete="family-name"
                    error={formState.errors.lastName?.message}
                    {...register('lastName')}
                  />
                  <TextField
                    label={t('checkout.field.email')}
                    type="email"
                    autoComplete="email"
                    error={formState.errors.email?.message}
                    {...register('email')}
                  />
                  <TextField label={t('checkout.field.phone')} type="tel" autoComplete="tel" {...register('phone')} />
                </div>
                <p className={clsx('t-small t-muted', styles.note)}>{t('checkout.voucherTo')}</p>
              </>
            ) : (
              <div className={styles.guest}>
                <div>
                  <b>{t('checkout.account.title')}</b>
                  <span>{t('checkout.account.text')}</span>
                </div>
                <div className={styles.guestActions}>
                  <ButtonLink variant="lime" size="sm" to={withRedirect(paths.login, here)}>
                    {tc('signIn')}
                  </ButtonLink>
                  <ButtonLink size="sm" className={styles.guestAlt} to={withRedirect(paths.register, here)}>
                    {tc('signUp')}
                  </ButtonLink>
                </div>
              </div>
            )}
            <ProviderDetails experience={e} pack={pack} party={party} form={form} />
            <div className={styles.terms}>
              <Controller
                control={control}
                name="terms"
                render={({ field }) => (
                  <Checkbox checked={field.value} onChange={field.onChange}>
                    {t.rich('checkout.terms', {
                      terms: (chunks) => (
                        <Link to={paths.terms} className={styles.strong}>
                          {chunks}
                        </Link>
                      ),
                      privacy: (chunks) => (
                        <Link to={paths.privacy} className={styles.strong}>
                          {chunks}
                        </Link>
                      ),
                    })}
                  </Checkbox>
                )}
              />
              {formState.errors.terms && (
                <p className={styles.error} role="alert">
                  {formState.errors.terms.message}
                </p>
              )}
            </div>
          </section>

          <section className={styles.cs} aria-labelledby="co-pay">
            <div className={styles.csH}>
              <span className={styles.n}>3</span>
              <h2 id="co-pay" className="t-display">
                {t('checkout.payment')}
              </h2>
            </div>
            <div className={styles.paymode}>
              <div className={styles.paymodeHead}>
                <div>
                  <b>{t('checkout.payFull')}</b>
                  <span className="t-small t-muted">{t('checkout.payFullText')}</span>
                </div>
                <Pill tone="sand">{t('checkout.setByCardnd')}</Pill>
              </div>
              {referralOn && (
                <CouponBox
                  kind="activity"
                  value={couponValue}
                  onChange={(v) => {
                    setCouponValue(v);
                    if (!v) setCouponError(null);
                  }}
                  error={
                    couponError ??
                    (tooSmall ? t('checkout.couponMin', { min: referral?.minRentalSubtotalMad ?? 0 }) : undefined)
                  }
                  onError={setCouponError}
                  applied={coupon}
                  onApplied={setCoupon}
                  offer={best}
                  appliedAmountMad={tooSmall ? 0 : undefined}
                />
              )}
              <div className={styles.today}>
                <span>{t('checkout.today')}</span>
                {total ? <b className="t-display">{total}</b> : <Skeleton width={110} height={22} radius={6} />}
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHead}>
                <h3>{t('checkout.card')}</h3>
                <span className={styles.brands}>
                  <Pill tone="ink">VISA</Pill>
                  <Pill tone="ink">Mastercard</Pill>
                </span>
              </div>
              {/* The card form is Stripe's PaymentElement, in the shared card step sheet: never an app field. */}
              <div className={styles.stripe} role="note">
                <Icon name="creditCard" size={22} strokeWidth={1.9} />
                <span>
                  <b>{t('checkout.stripe.title')}</b>
                  {t('checkout.stripe.text')}
                </span>
              </div>
              <p className={clsx('t-small t-muted', styles.note)}>{tp('processedBy')}</p>
            </div>

            {currency !== 'MAD' && (
              <Alert tone="warn" icon="globe" className={styles.mt}>
                {t.rich('checkout.fx', { currency })}
              </Alert>
            )}
            {blocking.map((b) => (
              <Alert key={b} tone={b === 'eligibility' ? 'warn' : 'error'} className={styles.mt}>
                {t(`blocker.${b}`)}
              </Alert>
            ))}
            {quote.isError && !quote.isFetching && (
              <Alert tone="error" className={styles.mt}>
                {quote.error.message}{' '}
                <button type="button" className={styles.link} onClick={() => void quote.refetch()}>
                  {tc('retry')}
                </button>
              </Alert>
            )}
            {pageError && (
              <Alert tone="error" className={styles.mt}>
                {pageError.message}
              </Alert>
            )}
            <Button
              type="submit"
              variant="saffron"
              block
              className={styles.payGo}
              loading={busy}
              disabled={blockers.some((b) => b === 'day' || b === 'eligibility' || b === 'cutoff') || !q}
            >
              {!busy && <Icon name="lock" size={18} strokeWidth={2} />}
              {total ? t('checkout.payTotal', { total }) : t('checkout.pay')}
            </Button>
          </section>
        </form>

        <aside className={styles.sum} aria-label={t('checkout.summary')}>
          <div className={styles.cs}>
            <div className={styles.sumExp}>
              <span className={styles.thumb}>
                <img src={e.image} alt="" />
              </span>
              <div className={styles.sumText}>
                <b className="t-display">{e.title}</b>
                <span className="t-small t-muted">
                  {e.place} · {e.duration}
                </span>
              </div>
            </div>
            <PriceLines lines={q?.lines} total={q?.total} stale={quote.isPlaceholderData} unitOrder="quantity-first" />
            <div className={styles.policy}>
              <Icon name="calendar" size={18} strokeWidth={1.9} />
              <span>{t.rich('checkout.policy', { cancellation: e.cancellation, b: (chunks) => <b>{chunks}</b> })}</span>
            </div>
          </div>
        </aside>
      </div>

      <StickyActionBar
        amount={total ?? <Skeleton width={110} height={22} radius={6} />}
        caption={`${t('party.short', { count: party.adults + party.children + party.infants })} · ${f.dayShort(date)}${time ? ` · ${time}` : ''}`}
        action={
          <Button
            type="submit"
            form={FORM_ID}
            variant="saffron"
            loading={busy}
            disabled={blockers.some((b) => b === 'day' || b === 'eligibility' || b === 'cutoff') || !q}
          >
            {t('checkout.pay')}
          </Button>
        }
      />

      <PaymentSheet
        flow={flow}
        returnUrl={returnUrl}
        summary={
          <div className={styles.paySum}>
            <span className={styles.thumb}>
              <img src={e.image} alt="" />
            </span>
            <div className={styles.sumText}>
              <b className="t-display">{e.title}</b>
              <span className="t-small t-muted">
                {f.dayShort(date)}
                {timeLabel} · {partyLabel(e, party)}
              </span>
            </div>
          </div>
        }
      />
    </div>
  );
}

function CheckoutSkeleton() {
  const tc = useT(ns.common);
  return (
    <div className="l-wrap m-page" aria-busy="true" aria-label={tc('loading')}>
      <div className={styles.head}>
        <Skeleton width="60%" height={56} radius={10} />
      </div>
      <div className={styles.co}>
        <div className={styles.main}>
          <Skeleton height={220} radius={30} />
          <Skeleton height={260} radius={30} />
        </div>
        <aside className={styles.sum}>
          <Skeleton height={300} radius={30} />
        </aside>
      </div>
    </div>
  );
}
