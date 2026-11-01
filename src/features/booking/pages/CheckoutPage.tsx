import { zodResolver } from '@hookform/resolvers/zod';
import clsx from 'clsx';
import { useMemo, useState } from 'react';
import { useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { useLocation, useNavigate, useParams } from 'react-router';
import { paths, resultsUrl, vehicleUrl, withRedirect } from '@/app/paths';
import { StickyActionBar } from '@/app/shell/StickyActionBar';
import { useMoney } from '@/app/state/preferences';
import { Alert, Button, ButtonLink, EmptyState, Icon, Skeleton } from '@/design-system';
import { cityShort } from '@/features/vehicles/components/labels';
import { useUrlVehicleSearch } from '@/features/vehicles/components/vehicle/useUrlVehicleSearch';
import { ApiError } from '@/services';
import type { User, Vehicle, VehicleSearch } from '@/services/domain';
import { useCreateVehicleBooking, useRefundPolicy, useSession, useVehicle, useVehicleQuote } from '@/services/queries';
import {
  checkoutSchema,
  DRIVER_FIELDS,
  driverDefaults,
  type CheckoutValues,
} from '../components/checkout/checkoutForm';
import { CheckoutSummary } from '../components/checkout/CheckoutSummary';
import { DriverSection } from '../components/checkout/DriverSection';
import { PaymentSection } from '../components/checkout/PaymentSection';
import { TripSection } from '../components/checkout/TripSection';
import { StepsBar } from '../components/StepsBar';
import styles from './CheckoutPage.module.css';

const FORM_ID = 'checkout-form';

/** «Réservation & paiement» (screens 06 signed in, 07 guest). */
export default function CheckoutPage() {
  const { carId = '' } = useParams();
  const { search, apply } = useUrlVehicleSearch();
  const vehicle = useVehicle(carId);
  const session = useSession();

  if (vehicle.isPending || session.isPending) return <CheckoutSkeleton />;
  if (vehicle.isError) {
    const gone = vehicle.error instanceof ApiError && vehicle.error.code === 'not_found';
    return (
      <div className={clsx('l-wrap m-page', styles.state)}>
        {gone ? (
          <EmptyState
            icon="car"
            title="Ce véhicule n’est plus disponible"
            actions={<ButtonLink to={resultsUrl(search)}>Voir les véhicules disponibles</ButtonLink>}
          >
            Il a peut-être été retiré par l’agence. Choisissez un autre modèle pour vos dates.
          </EmptyState>
        ) : (
          <EmptyState
            icon="alert"
            title="Impossible de préparer votre réservation"
            actions={<Button onClick={() => void vehicle.refetch()}>Réessayer</Button>}
          >
            Vérifiez votre connexion, puis réessayez.
          </EmptyState>
        )}
      </div>
    );
  }
  return <CheckoutView vehicle={vehicle.data} user={session.data ?? null} search={search} apply={apply} />;
}

interface ViewProps {
  vehicle: Vehicle;
  user: User | null;
  search: VehicleSearch;
  apply: (patch: Partial<VehicleSearch>) => void;
}

function CheckoutView({ vehicle, user, search, apply }: ViewProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const money = useMoney();
  const quoteQ = useVehicleQuote(vehicle.id, search);
  const quote = quoteQ.data;
  const refund = useRefundPolicy(search.start, search.pickupTime).data;
  const create = useCreateVehicleBooking();
  const [editing, setEditing] = useState(false);
  const [guestBox, setGuestBox] = useState(!user);
  // A booking whose card payment must still be taken (Stripe Elements mounts in the next step).
  const [awaitingPayment, setAwaitingPayment] = useState(false);
  const city = cityShort(search.city);

  const resolver = useMemo(() => zodResolver(checkoutSchema(search.delivery)), [search.delivery]);
  const form = useForm<CheckoutValues>({ resolver, defaultValues: driverDefaults(user) });
  const { register, control, handleSubmit, setFocus, formState } = form;
  const [licence, terms] = useWatch({ control, name: ['licenceYears', 'terms'] });
  const blocked = licence === 'lt2' || !terms;

  const submit = handleSubmit(
    (v) => {
      create.mutate(
        {
          vehicleId: vehicle.id,
          search,
          delivery: { enabled: search.delivery, address: search.delivery ? v.address.trim() : '' },
          driver: {
            firstName: v.firstName.trim(),
            lastName: v.lastName.trim(),
            email: v.email.trim(),
            phone: `+212 ${v.phone.trim()}`,
            licenceYears: v.licenceYears,
          },
          coupon: v.coupon.trim() || undefined,
        },
        {
          onSuccess: (b) => {
            if (b.payment?.clientSecret && !b.payment.zeroFee) setAwaitingPayment(true);
            else navigate(paths.confirmation(b.id));
          },
        },
      );
    },
    (errors: FieldErrors<CheckoutValues>) => {
      // A signed-in driver summary hides the fields: open the form so the errors are visible.
      if (DRIVER_FIELDS.some((f) => errors[f])) setEditing(true);
    },
  );

  const apiError = create.error;
  const payError = awaitingPayment ? (
    <Alert tone="warn" className={styles.payError}>
      Réservation enregistrée, en attente de paiement : retrouvez-la dans Mes voyages, onglet « À payer ».
    </Alert>
  ) : (
    apiError && (
      <Alert tone="error" className={styles.payError}>
        {apiError.message}
        {apiError instanceof ApiError && apiError.code === 'unauthorized' && (
          <>
            {' '}
            <ButtonLink
              variant="ghost"
              size="sm"
              to={withRedirect(paths.login, location.pathname + location.search)}
              className={styles.inlineBtn}
            >
              Se connecter
            </ButtonLink>
          </>
        )}
      </Alert>
    )
  );

  const today = quote ? money(quote.payOnline) : '';

  return (
    <div className="l-wrap m-page">
      <StepsBar current={1} />
      <div className={styles.pageHd}>
        <div>
          <h1 className="t-display">
            Plus que quelques <span className={clsx('t-serif', styles.serif)}>détails.</span>
          </h1>
          <p className="t-lead">Vous ne serez débité qu'après la confirmation d'une agence vérifiée.</p>
        </div>
      </div>

      <div className={styles.co}>
        <form id={FORM_ID} className={styles.main} noValidate onSubmit={(e) => void submit(e)}>
          {guestBox && !user && (
            <div className={styles.guestBox}>
              <div>
                <b>Déjà un compte ?</b>
                <span>Connectez-vous pour retrouver vos informations, ou continuez en invité.</span>
              </div>
              <div className={styles.guestActs}>
                <ButtonLink
                  variant="lime"
                  size="sm"
                  to={withRedirect(paths.login, location.pathname + location.search)}
                >
                  Se connecter
                </ButtonLink>
                <Button
                  size="sm"
                  className={styles.guestGo}
                  onClick={() => {
                    setGuestBox(false);
                    setFocus('firstName');
                  }}
                >
                  Continuer en invité
                </Button>
              </div>
            </div>
          )}

          <TripSection
            vehicle={vehicle}
            search={search}
            city={city}
            onDelivery={(delivery) => apply({ delivery })}
            onEditDates={() => navigate(vehicleUrl(vehicle.id, search))}
            address={register('address')}
            addressError={formState.errors.address?.message}
          />
          <DriverSection form={form} user={user} editing={editing} onEdit={() => setEditing(true)} />
          <PaymentSection
            quote={quote}
            refund={refund}
            coupon={register('coupon')}
            couponError={formState.errors.coupon?.message}
            error={payError}
            payButton={
              <Button
                type="submit"
                block
                className={styles.payGo}
                disabled={blocked || !quote}
                loading={create.isPending}
              >
                {!create.isPending && <Icon name="lock" size={18} strokeWidth={2} />}
                {today ? `Pré-autoriser ${today}` : 'Pré-autoriser'}
              </Button>
            }
          />
        </form>

        <aside className={styles.sum} aria-label="Récapitulatif">
          <CheckoutSummary
            vehicle={vehicle}
            city={city}
            quote={quote}
            quoteError={quoteQ.isError}
            onRetry={() => void quoteQ.refetch()}
          />
        </aside>
      </div>

      <StickyActionBar
        amount={today || '—'}
        caption="pré-autorisés aujourd'hui"
        action={
          <Button type="submit" form={FORM_ID} disabled={blocked || !quote} loading={create.isPending}>
            {!create.isPending && <Icon name="lock" size={17} strokeWidth={2} />}
            Pré-autoriser
          </Button>
        }
      />
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="l-wrap" aria-busy="true" aria-label="Chargement de la réservation">
      <div className={styles.skSteps}>
        <Skeleton width={420} height={24} radius={999} />
      </div>
      <div className={styles.pageHd}>
        <Skeleton width="min(620px, 90%)" height={56} radius={14} />
      </div>
      <div className={styles.co}>
        <div className={styles.main}>
          <Skeleton height={280} radius={30} />
          <Skeleton height={320} radius={30} />
        </div>
        <div className={styles.sum}>
          <Skeleton height={430} radius={30} />
        </div>
      </div>
    </div>
  );
}
