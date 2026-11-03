import { paths, resultsUrl, vehicleUrl } from '@/app/paths';
import { useFormat } from '@/app/state/preferences';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { Button, ButtonLink, Icon, Pill, type PillTone } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { Trip } from '@/services/domain';
import { messages, type AccountKey } from '../../i18n';
import { MiniVoucher } from './MiniVoucher';
import { TripLayout, TripLine, TripTitle } from './TripLayout';
import { TripRating } from './TripRating';

/** `label`: the message key of each pill. */
const STATUS: Record<Trip['status'], { label: AccountKey; tone: PillTone }> = {
  pending: { label: 'status.pending', tone: 'warn' },
  confirmed: { label: 'status.confirmed', tone: 'lime' },
  completed: { label: 'status.completed', tone: 'ink' },
  cancelled: { label: 'status.cancelled', tone: 'sand' },
};

const EXTENSION: Record<NonNullable<Trip['extension']>['status'], { label: AccountKey; tone: PillTone }> = {
  pending: { label: 'extension.pending', tone: 'saffron' },
  accepted: { label: 'extension.accepted', tone: 'mint' },
  rejected: { label: 'extension.rejected', tone: 'sand' },
};

function statusPill(trip: Trip): { label: AccountKey; tone: PillTone } {
  if (trip.kind === 'experience' && trip.status === 'confirmed')
    return { label: 'status.experienceConfirmed', tone: 'saffron' };
  return STATUS[trip.status];
}

/** What a card asks the page to open (the sheets live on the page, so they survive the list refresh). */
export type TripAction = { kind: 'cancel' } | { kind: 'extend' } | { kind: 'rate'; stars: number };

interface TripCardProps {
  trip: Trip;
  onAction: (trip: Trip, action: TripAction) => void;
  /** Stars given in this visit (the server then stops offering the rating). */
  rated?: number;
  onDownload: (tripId: string) => void;
  downloading?: boolean;
}

/** One booking in «Mes voyages»: status, dates, voucher, rating and the actions the server allows for it. */
export function TripCard({ trip, onAction, rated = 0, onDownload, downloading }: TripCardProps) {
  const t = useT(messages);
  const tc = useT(ns.common);
  const f = useFormat();
  const { search } = useVehicleSearch();

  const vehicle = trip.kind === 'vehicle';
  const upcoming = trip.status === 'pending' || trip.status === 'confirmed';
  const pill = statusPill(trip);
  const ext = trip.extension ? EXTENSION[trip.extension.status] : null;

  // Experiences (TR-09): what the card holds or was charged, in its own currency (else the total), and which.
  const paidAmount = trip.charged ? f.charge(trip.charged.amount, trip.charged.currency) : f.money(trip.total);
  const details = !vehicle
    ? t(trip.paymentStatus === 'paid' ? 'trip.paid' : trip.paymentStatus === 'preauthorised' ? 'trip.held' : 'trip.amount', {
        day: f.dayShort(trip.start),
        amount: paidAmount,
      })
    : upcoming
      ? `${trip.place} · ${f.dayShort(trip.start)} · ${trip.pickupTime} → ${f.dayShort(trip.end)} · ${trip.returnTime}`
      : `${trip.city} · ${f.range(trip.start, trip.end)}`;

  const cancelBtn = trip.canCancel && (
    <Button variant="ghost" size="sm" onClick={() => onAction(trip, { kind: 'cancel' })}>
      {tc('cancel')}
    </Button>
  );
  const extendBtn = trip.canExtend && (
    <Button variant="ghost" size="sm" onClick={() => onAction(trip, { kind: 'extend' })}>
      {t('trip.extend')}
    </Button>
  );
  const messagesLink = (
    <ButtonLink variant="ghost" size="sm" to={paths.messages}>
      <Icon name="chat" size={16} strokeWidth={1.9} />
      {tc('messages')}
    </ButtonLink>
  );

  let actions;
  if (!upcoming) {
    actions = (
      <>
        {trip.voucherPdf && trip.status === 'completed' && (
          <Button variant="ghost" size="sm" loading={downloading} onClick={() => onDownload(trip.id)}>
            {t('trip.voucherPdf')}
          </Button>
        )}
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
          {t('trip.bookAgain')}
        </ButtonLink>
      </>
    );
  } else if (!vehicle) {
    actions = (
      <>
        <ButtonLink variant="ghost" size="sm" to={paths.experienceBooked(trip.id)}>
          {t('trip.seeVoucher')}
        </ButtonLink>
        {cancelBtn}
      </>
    );
  } else if (trip.status === 'pending') {
    actions = (
      <>
        <ButtonLink variant="ghost" size="sm" to={paths.confirmation(trip.id)}>
          {t('trip.seeVoucher')}
        </ButtonLink>
        {messagesLink}
        {extendBtn}
        {cancelBtn}
      </>
    );
  } else {
    actions = extendBtn || cancelBtn ? (
      <>
        {extendBtn}
        {cancelBtn}
      </>
    ) : (
      messagesLink
    );
  }

  return (
    <TripLayout image={trip.image} alt={trip.title} look={trip.imageLook} actions={actions}>
      <Pill tone={pill.tone} className={trip.status === 'pending' ? 'm-live-s' : undefined}>
        {t(pill.label)}
      </Pill>
      {ext && upcoming && (
        <>
          {' '}
          <Pill tone={ext.tone}>{t(ext.label)}</Pill>
        </>
      )}
      <TripTitle>{trip.title}</TripTitle>
      <TripLine>{details}</TripLine>
      {vehicle && trip.status === 'pending' && (
        <TripLine>{t.rich('trip.preauthorised', { amount: f.money(trip.payOnline) })}</TripLine>
      )}
      {trip.extension && upcoming && (
        <TripLine>
          {t.rich('trip.extensionRequested', {
            day: f.dayShort(trip.extension.returnDate),
            time: trip.extension.returnTime,
          })}
          {trip.extension.newTotal !== undefined
            ? t('trip.extensionTotal', { amount: f.money(trip.extension.newTotal) })
            : ''}
          {trip.extension.status === 'pending' ? t('trip.extensionAwaiting') : ''}
        </TripLine>
      )}
      {vehicle && trip.status === 'confirmed' && trip.pin && (
        <MiniVoucher
          reference={trip.ref}
          pin={trip.pin}
          onDownload={trip.voucherPdf ? () => onDownload(trip.id) : undefined}
          downloading={downloading}
        />
      )}
      {(trip.canRate || rated > 0) && (
        <TripRating
          value={rated}
          kind={trip.kind}
          onRate={(stars) => onAction(trip, { kind: 'rate', stars })}
          disabled={rated > 0}
        />
      )}
    </TripLayout>
  );
}
