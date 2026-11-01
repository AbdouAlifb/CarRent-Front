import clsx from 'clsx';
import { useState } from 'react';
import { useMoney } from '@/app/state/preferences';
import { Alert, Button, Icon, OptionCard, TextField } from '@/design-system';
import type { ExperienceQuote, ExperiencePickup, ExperiencePickupChoice } from '@/services/domain';
import { coordsFromMapsLink } from '../checkout';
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

/**
 * Hotel or riad pickup (`meetingMode: 'pickup'`): the supplier's places (with their surcharge), or the hotel
 * address. A zone (radius or area) needs the hotel's location: the device position or a Google Maps link
 * (no address search service in this version, Decision 79). The server decides if it is served (the quote).
 */
export function PickupPicker({ pickup, value, onChange, verdict, missing }: Props) {
  const money = useMoney();
  const [address, setAddress] = useState(value?.address ?? '');
  const [link, setLink] = useState('');
  const [locError, setLocError] = useState<string | null>(null);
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
    onChange({ address: address.trim() || 'Position partagée', lat, lng });
  };
  const useDevice = () => {
    if (!('geolocation' in navigator)) {
      setLocError('Votre appareil ne partage pas sa position : collez plutôt un lien Google Maps.');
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
        setLocError('Position indisponible : autorisez la localisation ou collez un lien Google Maps.');
      },
      { timeout: 10_000, maximumAge: 60_000 },
    );
  };
  const readLink = (text: string) => {
    setLink(text);
    if (!text.trim()) return;
    const c = coordsFromMapsLink(text);
    if (c) setPoint(c.lat, c.lng);
    else setLocError('Ce lien ne contient pas de position : ouvrez le lieu dans Google Maps, puis copiez le lien.');
  };

  return (
    <div className={styles.pick}>
      <div className={styles.head}>
        <Icon name="pin" size={18} strokeWidth={2} />
        <b>Prise en charge à votre hôtel ou riad</b>
      </div>

      {pickup.coverage === 'place_list' && (
        <div className={styles.places} role="radiogroup" aria-label="Point de prise en charge">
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
              <span className={clsx('t-small', styles.fee)}>{p.surcharge > 0 ? `+${money(p.surcharge)}` : 'Inclus'}</span>
            </OptionCard>
          ))}
        </div>
      )}

      {pickup.coverage !== 'place_list' && (
        <TextField
          label="Adresse de votre hôtel ou riad"
          value={address}
          autoComplete="street-address"
          placeholder="Nom de l’hôtel, rue, quartier"
          onChange={(ev) => setAddress(ev.target.value)}
          onBlur={commitAddress}
          error={missing && !address.trim() ? 'Indiquez l’adresse de prise en charge.' : undefined}
          hint={
            pickup.coverage === 'on_confirmation'
              ? 'Le prestataire confirme la prise en charge à cette adresse.'
              : undefined
          }
        />
      )}

      {zone && (
        <div className={styles.locate}>
          <Button type="button" variant="ghost" size="sm" loading={locating} onClick={useDevice}>
            {!locating && <Icon name="pin" size={16} strokeWidth={2} />}
            Utiliser ma position
          </Button>
          <TextField
            label="Ou un lien Google Maps de l’hôtel"
            value={link}
            inputMode="url"
            onChange={(ev) => readLink(ev.target.value)}
            className={styles.link}
          />
        </div>
      )}
      {zone && missing && !located && (
        <p className={styles.err} role="alert">
          Partagez la position de votre hôtel pour vérifier la zone de prise en charge.
        </p>
      )}
      {locError && (
        <p className={styles.err} role="alert">
          {locError}
        </p>
      )}

      {verdict && value && (
        <Alert tone={verdict.covered || verdict.needsConfirmation ? 'ok' : 'error'} className={styles.verdict}>
          {verdict.covered
            ? `${verdict.placeName ?? 'Adresse desservie'}${verdict.surcharge > 0 ? ` · supplément ${money(verdict.surcharge)}` : ''}.`
            : verdict.needsConfirmation
              ? 'Le prestataire confirmera la prise en charge à cette adresse.'
              : 'Cette adresse n’est pas desservie par la prise en charge : choisissez une autre adresse.'}
        </Alert>
      )}
      {missing && pickup.coverage === 'place_list' && !value?.placeId && (
        <p className={styles.err} role="alert">
          Choisissez votre point de prise en charge.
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
