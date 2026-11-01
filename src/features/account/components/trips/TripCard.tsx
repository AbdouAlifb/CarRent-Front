import { useState } from 'react';
import { paths, resultsUrl, vehicleUrl } from '@/app/paths';
import { useMoney } from '@/app/state/preferences';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { Button, ButtonLink, Icon, Pill, useToast, type PillTone } from '@/design-system';
import { formatDayShort, formatRange } from '@/lib/format';
import type { Trip } from '@/services/domain';
import { useRateTrip } from '@/services/queries';
import { CancelTripSheet } from './CancelTripSheet';
import { MiniVoucher } from './MiniVoucher';
import { TripLayout, TripLine, TripTitle } from './TripLayout';
import { TripRating } from './TripRating';

const STATUS: Record<Trip['status'], { label: string; tone: PillTone }> = {
  pending: { label: 'En attente de confirmation', tone: 'warn' },
  confirmed: { label: 'Confirmée', tone: 'lime' },
  completed: { label: 'Terminée', tone: 'ink' },
  cancelled: { label: 'Annulée', tone: 'sand' },
};

function statusPill(trip: Trip) {
  if (trip.kind === 'experience' && trip.status === 'confirmed')
    return { label: 'Expérience confirmée', tone: 'saffron' as const };
  return STATUS[trip.status];
}

/** One booking in «Mes voyages»: status, dates, voucher, rating and the actions its status allows. */
export function TripCard({ trip }: { trip: Trip }) {
  const money = useMoney();
  const toast = useToast();
  const { search } = useVehicleSearch();
  const rate = useRateTrip();
  const [cancelOpen, setCancelOpen] = useState(false);
  // Kept locally: once rated, the server no longer offers the rating (`canRate` false).
  const [rated, setRated] = useState(0);

  const vehicle = trip.kind === 'vehicle';
  const upcoming = trip.status === 'pending' || trip.status === 'confirmed';
  const pill = statusPill(trip);

  const onRate = (stars: number) =>
    rate.mutate(
      { id: trip.id, stars },
      {
        onSuccess: () => {
          setRated(stars);
          toast.show('Merci pour votre avis !');
        },
      },
    );

  const details = !vehicle
    ? `${formatDayShort(trip.start)} · ${money(trip.total)} payés`
    : upcoming
      ? `${trip.place} · ${formatDayShort(trip.start)} · ${trip.pickupTime} → ${formatDayShort(trip.end)} · ${trip.returnTime}`
      : `${trip.city} · ${formatRange(trip.start, trip.end)}`;

  let actions;
  if (!upcoming) {
    actions = (
      <ButtonLink
        variant="ghost"
        size="sm"
        to={
          vehicle
            ? trip.vehicleId
              ? vehicleUrl(trip.vehicleId, { ...search, city: trip.city || search.city })
              : resultsUrl({ ...search, city: trip.city })
            : paths.experiences
        }
      >
        Réserver à nouveau
      </ButtonLink>
    );
  } else if (!vehicle) {
    actions = (
      <ButtonLink variant="ghost" size="sm" to={paths.experienceBooked(trip.id)}>
        Voir le bon
      </ButtonLink>
    );
  } else if (trip.status === 'pending') {
    actions = (
      <>
        <ButtonLink variant="ghost" size="sm" to={paths.confirmation(trip.id)}>
          Voir le bon
        </ButtonLink>
        <ButtonLink variant="ghost" size="sm" to={paths.messages}>
          <Icon name="chat" size={16} strokeWidth={1.9} />
          Messages
        </ButtonLink>
      </>
    );
  } else {
    actions = (
      <>
        <Button variant="ghost" size="sm" onClick={() => toast.show('Pour prolonger, contactez l’assistance 24/7.')}>
          Prolonger
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setCancelOpen(true)}>
          Annuler
        </Button>
      </>
    );
  }

  return (
    <TripLayout image={trip.image} alt={trip.title} look={trip.imageLook} actions={actions}>
      <Pill tone={pill.tone} className={trip.status === 'pending' ? 'm-live-s' : undefined}>
        {pill.label}
      </Pill>
      <TripTitle>{trip.title}</TripTitle>
      <TripLine>{details}</TripLine>
      {vehicle && trip.status === 'pending' && (
        <TripLine>
          {money(trip.payOnline)} pré-autorisés. Débit et bon de réservation dès qu’une agence confirme.
        </TripLine>
      )}
      {vehicle && trip.status === 'confirmed' && trip.pin && <MiniVoucher reference={trip.ref} pin={trip.pin} />}
      {(trip.canRate || rated > 0) && (
        <TripRating value={rated} onRate={onRate} disabled={rated > 0 || rate.isPending} />
      )}
      {cancelOpen && <CancelTripSheet trip={trip} open onClose={() => setCancelOpen(false)} />}
    </TripLayout>
  );
}
