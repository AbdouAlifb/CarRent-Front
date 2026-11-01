import { zodResolver } from '@hookform/resolvers/zod';
import clsx from 'clsx';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, type FieldErrors } from 'react-hook-form';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { paths, withRedirect } from '@/app/paths';
import { StickyActionBar } from '@/app/shell/StickyActionBar';
import { useMoney, usePreferences } from '@/app/state/preferences';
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
import { formatDayShort } from '@/lib/format';
import type { Experience, ExperiencePickupChoice, ExperienceSelection, User } from '@/services/domain';
import {
  useCreateExperienceBooking,
  useExperience,
  useExperienceQuote,
  useExperienceSlots,
  useSession,
} from '@/services/queries';
import {
  BLOCKER_TEXT,
  checkoutDefaults,
  checkoutSchema,
  detailNeeds,
  driverRange,
  payBlockers,
  pickupChosen,
  toBookingInput,
  type CheckoutValues,
} from '../checkout';
import { FreeEntryBlock } from '../components/FreeEntryBlock';
import { PickupPicker } from '../components/PickupPicker';
import { ProviderDetails } from '../components/ProviderDetails';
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
  const seo = <Seo title="Réservation de l’expérience" path={paths.experienceCheckout(id)} noindex />;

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
          title={e ? 'Sélection incomplète' : 'Cette expérience n’est plus disponible'}
          actions={
            <ButtonLink size="sm" to={e ? (e.path ?? paths.experience(e.id)) : paths.experiences}>
              {e ? 'Choisir une date' : 'Voir les expériences'}
            </ButtonLink>
          }
        >
          {e
            ? 'Choisissez une date et vos participants sur la fiche de l’expérience.'
            : (experience.error?.message ?? 'Réessayez dans un instant.')}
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
  const money = useMoney();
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
  const q = quote.data;
  const create = useCreateExperienceBooking();
  const [editing, setEditing] = useState(false);
  const [tried, setTried] = useState(false);

  const toast = useToast();
  const flow = usePaymentFlow({
    onPaid: (b) => {
      toast.show('Réservation enregistrée');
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
      const input = toBookingInput(sel, pack, v, currency);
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
      <div className={styles.steps} aria-label="Étapes de la réservation">
        <span className={clsx(styles.k, styles.done)}>
          <i>
            <Icon name="check" size={12} strokeWidth={3} />
          </i>
          Expérience
        </span>
        <span className={styles.bar} />
        <span className={clsx(styles.k, styles.now)} aria-current="step">
          <i>2</i>Réservation &amp; paiement
        </span>
        <span className={styles.bar} />
        <span className={styles.k}>
          <i>3</i>Confirmation
        </span>
      </div>
      <div className={styles.head}>
        <h1 className="t-display">
          Plus que quelques <span className="t-serif">détails.</span>
        </h1>
        <p className="t-lead">Paiement sécurisé en ligne, bon envoyé par e-mail dès la confirmation.</p>
      </div>

      <div className={styles.co}>
        <form id={FORM_ID} className={styles.main} noValidate onSubmit={(ev) => void submit(ev)}>
          <section className={styles.cs} aria-labelledby="co-exp">
            <div className={styles.csH}>
              <span className={styles.n}>1</span>
              <h2 id="co-exp" className="t-display">
                Votre expérience
              </h2>
            </div>
            <div className={styles.recap}>
              <dl className={styles.recapGrid}>
                <div>
                  <dt className="t-mono">DATE</dt>
                  <dd>
                    {formatDayShort(date)}
                    {timeLabel}
                  </dd>
                </div>
                <div>
                  <dt className="t-mono">FORMULE</dt>
                  <dd>{pack?.label}</dd>
                </div>
                <div>
                  <dt className="t-mono">PARTICIPANTS</dt>
                  <dd>{partyLabel(e, party)}</dd>
                </div>
                <div>
                  <dt className="t-mono">OPTIONS</dt>
                  <dd>{addons.length ? addons.map((a) => a.label).join(', ') : 'Aucune'}</dd>
                </div>
              </dl>
              <Link className={styles.link} to={detailUrl(e, base)}>
                Modifier
              </Link>
            </div>
            {!dayOpen && (
              <Alert tone="error" className={styles.mt}>
                <b>Ce départ n’est plus disponible.</b> Choisissez une autre date sur la fiche de l’expérience.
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
                Vos coordonnées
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
                      Modifier
                    </button>
                  </div>
                ) : null}
                <div className={clsx(styles.contact, !editing && styles.hidden)}>
                  <TextField
                    label="Prénom *"
                    autoComplete="given-name"
                    error={formState.errors.firstName?.message}
                    {...register('firstName')}
                  />
                  <TextField
                    label="Nom *"
                    autoComplete="family-name"
                    error={formState.errors.lastName?.message}
                    {...register('lastName')}
                  />
                  <TextField
                    label="E-mail *"
                    type="email"
                    autoComplete="email"
                    error={formState.errors.email?.message}
                    {...register('email')}
                  />
                  <TextField label="Téléphone" type="tel" autoComplete="tel" {...register('phone')} />
                </div>
                <p className={clsx('t-small t-muted', styles.note)}>Votre bon de réservation est envoyé à cette adresse.</p>
              </>
            ) : (
              <div className={styles.guest}>
                <div>
                  <b>Un compte est nécessaire</b>
                  <span>
                    Connectez-vous ou créez un compte : votre bon et vos échanges avec le prestataire y sont rattachés.
                  </span>
                </div>
                <div className={styles.guestActions}>
                  <ButtonLink variant="lime" size="sm" to={withRedirect(paths.login, here)}>
                    Se connecter
                  </ButtonLink>
                  <ButtonLink size="sm" className={styles.guestAlt} to={withRedirect(paths.register, here)}>
                    Créer un compte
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
                    J’ai lu et j’accepte les{' '}
                    <Link to={paths.terms} className={styles.strong}>
                      Conditions générales
                    </Link>{' '}
                    et la{' '}
                    <Link to={paths.privacy} className={styles.strong}>
                      Politique de confidentialité
                    </Link>
                    .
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
                Paiement
              </h2>
            </div>
            <div className={styles.paymode}>
              <div className={styles.paymodeHead}>
                <div>
                  <b>Vous payez la totalité en ligne</b>
                  <span className="t-small t-muted">
                    Le total est pré-autorisé sur votre carte à la réservation, puis débité quand le prestataire
                    confirme ; votre bon est alors envoyé par e-mail. Rien à régler sur place.
                  </span>
                </div>
                <Pill tone="sand">Défini par Cardnd</Pill>
              </div>
              <div className={styles.today}>
                <span>Aujourd’hui, pré-autorisé</span>
                {total ? <b className="t-display">{total}</b> : <Skeleton width={110} height={22} radius={6} />}
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHead}>
                <h3>Carte bancaire</h3>
                <span className={styles.brands}>
                  <Pill tone="ink">VISA</Pill>
                  <Pill tone="ink">Mastercard</Pill>
                </span>
              </div>
              {/* The card form is Stripe's PaymentElement, in the shared card step sheet: never an app field. */}
              <div className={styles.stripe} role="note">
                <Icon name="creditCard" size={22} strokeWidth={1.9} />
                <span>
                  <b>Formulaire de carte sécurisé Stripe</b>
                  Il s’ouvre après « Payer », avec le montant exact pré-autorisé sur votre carte.
                </span>
              </div>
              <p className={clsx('t-small t-muted', styles.note)}>
                Paiement traité par Stripe. Vos coordonnées bancaires ne transitent jamais par Cardnd.
              </p>
            </div>

            {currency !== 'MAD' && (
              <Alert tone="warn" icon="globe" className={styles.mt}>
                Votre carte est débitée en {currency}, au taux de Cardnd au moment du paiement : le montant exact
                s’affiche avant la validation de la carte. Les montants en {currency} de cette page sont indicatifs.
              </Alert>
            )}
            {blocking.map((b) => (
              <Alert key={b} tone={b === 'eligibility' ? 'warn' : 'error'} className={styles.mt}>
                {BLOCKER_TEXT[b]}
              </Alert>
            ))}
            {quote.isError && !quote.isFetching && (
              <Alert tone="error" className={styles.mt}>
                {quote.error.message}{' '}
                <button type="button" className={styles.link} onClick={() => void quote.refetch()}>
                  Réessayer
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
              {total ? `Payer ${total}` : 'Payer'}
            </Button>
          </section>
        </form>

        <aside className={styles.sum} aria-label="Récapitulatif">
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
              <span>
                Si vos plans changent : <b>{e.cancellation}</b>
              </span>
            </div>
          </div>
        </aside>
      </div>

      <StickyActionBar
        amount={total ?? <Skeleton width={110} height={22} radius={6} />}
        caption={`${party.adults + party.children + party.infants} pers. · ${formatDayShort(date)}${time ? ` · ${time}` : ''}`}
        action={
          <Button
            type="submit"
            form={FORM_ID}
            variant="saffron"
            loading={busy}
            disabled={blockers.some((b) => b === 'day' || b === 'eligibility' || b === 'cutoff') || !q}
          >
            Payer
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
                {formatDayShort(date)}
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
  return (
    <div className="l-wrap m-page" aria-busy="true" aria-label="Chargement">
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
