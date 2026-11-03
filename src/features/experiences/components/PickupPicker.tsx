import clsx from 'clsx';
import { useState } from 'react';
import { useFormat } from '@/app/state/preferences';
import { Alert, Button, Icon, OptionCard, TextField } from '@/design-system';
import { useT } from '@/i18n';
import type { ExperienceQuote, ExperiencePickup, ExperiencePickupChoice } from '@/services/domain';
import { coordsFromMapsLink } from '../checkout';
import { messages } from '../i18n';
import styles from './PickupPicker.module.css';

interface Props {
  pickup: ExperiencePickup;
  value: ExperiencePickupChoice | undefined;
  onChange: (value: ExperiencePickupChoice | undefined) => void;
  /** The server's verdict on the current choice (quote `pickupSelection`). */
  verdict: ExperienceQuote['pickup'];
  /** Shown after a «Payer» without a pickup. */
  missing?: boolean;
}

/** Why the hotel's location could not be read (message `pickup.error.<code>`, translated at render). */
type LocError = 'noGeo' | 'denied' | 'badLink';

/**
 * Hotel or riad pickup (`meetingMode: 'pickup'`): the supplier's places (with their surcharge), or the hotel
 * address. A zone (radius or area) needs the hotel's location: the device position or a Google Maps link
 * (no address search service in this version, Decision 79). The server decides if it is served (the quote).
 */
export function PickupPicker({ pickup, value, onChange, verdict, missing }: Props) {
  const t = useT(messages);
  const { money } = useFormat();
  const [address, setAddress] = useState(value?.address ?? '');
  const [link, setLink] = useState('');
  const [locError, setLocError] = useState<LocError | null>(null);
  const [locating, setLocating] = useState(false);
  const zone = pickup.coverage === 'radius' || pickup.coverage === 'area';
  const located = Number.isFinite(value?.lat) && Number.isFinite(value?.lng);

  const commitAddress = () => {
    const a = address.trim();
    if (pickup.coverage === 'on_confirmation') onChange(a ? { address: a } : undefined);
    else if (zone && value) onChange({ ...value, address: a });
  };
  const setPoint = (lat: number, lng: number) => {
    setLocError(null);
    // i18n-ignore: the pickup address sent to the provider when none was typed (a server value, never shown here)
    onChange({ address: address.trim() || 'Position partagée', lat, lng });
  };
  const useDevice = () => {
    if (!('geolocation' in navigator)) {
      setLocError('noGeo');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setPoint(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setLocating(false);
        setLocError('denied');
      },
      { timeout: 10_000, maximumAge: 60_000 },
    );
  };
  const readLink = (text: string) => {
    setLink(text);
    if (!text.trim()) return;
    const c = coordsFromMapsLink(text);
    if (c) setPoint(c.lat, c.lng);
    else setLocError('badLink');
  };

  return (
    <div className={styles.pick}>
      <div className={styles.head}>
        <Icon name="pin" size={18} strokeWidth={2} />
        <b>{t('pickup.title')}</b>
      </div>

      {pickup.coverage === 'place_list' && (
        <div className={styles.places} role="radiogroup" aria-label={t('pickup.places')}>
          {pickup.places.map((p) => (
            <OptionCard
              key={p.id}
              size="sm"
              selected={value?.placeId === p.id}
              onClick={() => onChange({ placeId: p.id, address: p.name })}
            >
              <span className={styles.placeText}>
                <b>{p.name}</b>
                {p.instructions && <span className="t-small t-muted">{p.instructions}</span>}
              </span>
              <span className={clsx('t-small', styles.fee)}>
                {p.surcharge > 0 ? `+${money(p.surcharge)}` : t('pickup.included')}
              </span>
            </OptionCard>
          ))}
        </div>
      )}

      {pickup.coverage !== 'place_list' && (
        <TextField
          label={t('pickup.address')}
          value={address}
          autoComplete="street-address"
          placeholder={t('pickup.addressPlaceholder')}
          onChange={(ev) => setAddress(ev.target.value)}
          onBlur={commitAddress}
          error={missing && !address.trim() ? t('pickup.addressRequired') : undefined}
          hint={pickup.coverage === 'on_confirmation' ? t('pickup.addressHint') : undefined}
        />
      )}

      {zone && (
        <div className={styles.locate}>
          <Button type="button" variant="ghost" size="sm" loading={locating} onClick={useDevice}>
            {!locating && <Icon name="pin" size={16} strokeWidth={2} />}
            {t('pickup.useDevice')}
          </Button>
          <TextField
            label={t('pickup.link')}
            value={link}
            inputMode="url"
            onChange={(ev) => readLink(ev.target.value)}
            className={styles.link}
          />
        </div>
      )}
      {zone && missing && !located && (
        <p className={styles.err} role="alert">
          {t('pickup.locate')}
        </p>
      )}
      {locError && (
        <p className={styles.err} role="alert">
          {t(`pickup.error.${locError}`)}
        </p>
      )}

      {verdict && value && (
        <Alert tone={verdict.covered || verdict.needsConfirmation ? 'ok' : 'error'} className={styles.verdict}>
          {verdict.covered
            ? verdict.surcharge > 0
              ? t('pickup.verdict.placeFee', {
                  place: verdict.placeName ?? t('pickup.verdict.served'),
                  fee: money(verdict.surcharge),
                })
              : t('pickup.verdict.place', { place: verdict.placeName ?? t('pickup.verdict.served') })
            : verdict.needsConfirmation
              ? t('pickup.verdict.confirm')
              : t('pickup.verdict.outside')}
        </Alert>
      )}
      {missing && pickup.coverage === 'place_list' && !value?.placeId && (
        <p className={styles.err} role="alert">
          {t('blocker.pickup')}
        </p>
      )}
      {(pickup.confirmationTiming || pickup.instructions) && (
        <p className={clsx('t-small t-muted', styles.note)}>
          {[pickup.instructions, pickup.confirmationTiming].filter(Boolean).join(' ')}
        </p>
      )}
    </div>
  );
}
