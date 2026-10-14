import React from 'react';
import { ActivityPickup } from './types';

/**
 * Where the client is collected.
 *
 * A pickup option is unfulfillable without an address — the agency has nowhere to go —
 * yet neither client sent one until 2026-08-30, and the surcharge attached to a pickup
 * place was stored on the booking and charged to nobody. The backend now refuses such a
 * booking with 422 `pickup_required`, so the checkout has to ask.
 *
 * Only `place_list` coverage can be answered from here: the client picks one of the
 * supplier's own points, which needs no geocoding. `radius` and `area` coverage need the
 * client's address turned into coordinates, and no geocoder is wired into the storefront
 * yet (initiative question Q2, the map picker) — those render an explanation instead of
 * a field that cannot work. The booking stays blocked rather than going through without
 * a pickup address, which is the failure this whole change exists to stop.
 */

export interface PickupChoice {
  placeId?: string;
  address?: string;
  geo?: { lat: number; lng: number };
}

interface Props {
  pickup: ActivityPickup;
  value: PickupChoice | null;
  onChange: (choice: PickupChoice | null) => void;
  fmtPrice: (amount: number) => string;
  isEn: boolean;
}

const ActivityPickupPicker: React.FC<Props> = ({ pickup, value, onChange, fmtPrice, isEn }) => {
  const places = pickup.places || [];

  if (pickup.coverage === 'on_confirmation') return <div className="activity-checkout__field">
    <label>{isEn ? 'Pickup address — subject to provider confirmation' : 'Adresse de prise en charge — sous réserve de confirmation'}</label>
    <input required value={value?.address || ''} onChange={e => onChange({ address: e.target.value })} />
    <p>{isEn ? 'Your request is reviewed before payment is captured. An unconfirmed address is not a guarantee of pickup.' : 'Votre demande est vérifiée avant le prélèvement. Une adresse non confirmée ne garantit pas la prise en charge.'}</p>
  </div>;
  if (pickup.coverage !== 'place_list' || !places.length) {
    return (
      <div className="activity-checkout__block">
        <h3 className="activity-checkout__block-title">
          <i className="fas fa-van-shuttle" />
          {isEn ? 'Hotel pickup' : 'Prise en charge'}
        </h3>
        <p className="activity-checkout__pickup-note">
          {isEn
            ? 'This experience picks you up at your address. Booking it online is not available yet — please contact us to arrange your pickup point.'
            : "Cette expérience vous prend en charge à votre adresse. La réservation en ligne n'est pas encore disponible pour cette formule — contactez-nous pour convenir du point de ramassage."}
        </p>
      </div>
    );
  }

  return (
    <div className="activity-checkout__block">
      <h3 className="activity-checkout__block-title">
        <i className="fas fa-van-shuttle" />
        {isEn ? 'Pickup point' : 'Point de prise en charge'}
        <span className="activity-checkout__required">*</span>
      </h3>
      <p className="activity-checkout__pickup-note">
        {isEn
          ? 'Choose where the guide collects you. A surcharge, when there is one, is added to the total below.'
          : 'Choisissez où le guide vient vous chercher. Le supplément éventuel est ajouté au total ci-dessous.'}
      </p>

      <div className="activity-checkout__pickup-list">
        {places.map((place, i) => {
          const placeId = String(place._id ?? i);
          const selected = value?.placeId === placeId;
          const surcharge = (Number(place.surchargeMinor) || 0) / 100;
          return (
            <label
              key={placeId}
              className={`activity-checkout__pickup-option${selected ? ' activity-checkout__pickup-option--active' : ''}`}
            >
              <input
                type="radio"
                name="activity-pickup-place"
                checked={selected}
                onChange={() => onChange({
                  placeId,
                  address: place.address || place.name,
                  geo: place.geo,
                })}
              />
              <span className="activity-checkout__pickup-body">
                <span className="activity-checkout__pickup-name">{place.name}</span>
                {place.address && (
                  <span className="activity-checkout__pickup-address">{place.address}</span>
                )}
              </span>
              <span className="activity-checkout__pickup-price">
                {surcharge > 0 ? `+ ${fmtPrice(surcharge)}` : (isEn ? 'Included' : 'Inclus')}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
};

export default ActivityPickupPicker;
