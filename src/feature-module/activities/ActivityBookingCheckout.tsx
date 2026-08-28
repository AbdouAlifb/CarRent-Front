import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import axiosAuth from '../../core/services/axiosInstance';
import BASE_URL from '../../config';
import { activityImageAlt, resolveActivityImg } from './activityImgUtils';
import { all_routes } from '../router/all_routes';
import { useLanguage } from '../../core/context/LanguageContext';
import { useAuth } from '../../core/context/AuthContext';
import { Activity, ActivitySlot } from './types';
import { activityOptions, compareAtFor, defaultOption, groupPackInfo, hasPacks, participantBounds, priceFor, resolveOption, seasonalLabel, unitPriceFor } from './activityPricing';
import Select from 'react-select';
import { phoneCountries, detectDialCode } from '../../core/data/phoneCountries';
import { useCurrency } from '../../core/context/CurrencyContext';
import PaymentModal from '../booking/PaymentModal';
import ActivityAuthModal from './ActivityAuthModal';
import { ActivityPrivatePageSEO } from './ActivitySEO';
import { activityDetailPath } from './activityRouteUtils';
import './activities.css';

const todayISO = () => new Date().toISOString().slice(0, 10);

const ActivityBookingCheckout: React.FC = () => {
  // `effectiveCurrency`, not `currency`: it already falls back to MAD when the rates
  // are unavailable, so what the page displays and what Stripe charges cannot diverge.
  const { fmtPrice, effectiveCurrency } = useCurrency();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { client, isAuthenticated } = useAuth();
  const { translations, selectedLanguage } = useLanguage();
  const t = translations?.activities || {};
  const tb = t.booking || {};
  const isEn = selectedLanguage === 'en';

  const stateIn = (location.state || {}) as {
    selectedDate?: string;
    selectedTime?: string;
    participants?: number;
    selectedOptionId?: string | null;
  };
  // Carry the detail-page selection via router state OR the URL query
  // (?date&time&pax&opt) so reloads / direct links / any lost router state
  // still pre-fill the checkout instead of forcing the user to re-pick.
  const search = new URLSearchParams(location.search);
  const preState = {
    selectedDate: stateIn.selectedDate || search.get('date') || undefined,
    selectedTime: stateIn.selectedTime || search.get('time') || undefined,
    participants: stateIn.participants ?? (search.get('pax') ? Number(search.get('pax')) : undefined),
    selectedOptionId: stateIn.selectedOptionId || search.get('opt') || null,
  };

  const [activity, setActivity]   = useState<Activity | null>(null);
  const [slots, setSlots]         = useState<ActivitySlot[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);

  const [selectedDate, setSelectedDate]   = useState(preState.selectedDate || todayISO());
  const [selectedTime, setSelectedTime]   = useState(preState.selectedTime || '');
  const [participants, setParticipants]   = useState(preState.participants  || 2);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(preState.selectedOptionId || null);
  const [selectedAddonNames, setSelectedAddonNames] = useState<string[]>([]);

  const [fullName,         setFullName]         = useState('');
  const [email,            setEmail]            = useState('');
  const [phoneNumber,      setPhoneNumber]      = useState('');
  const [phoneDialCode,    setPhoneDialCode]    = useState(() => detectDialCode(''));
  const [specialRequests,  setSpecialRequests]  = useState('');
  const [waiverAccepted,   setWaiverAccepted]   = useState(false);
  const [promoCode,        setPromoCode]        = useState('');

  // Online payment popup (activities are online-only — client pays the full total).
  const [paymentModal, setPaymentModal] = useState<{
    open: boolean;
    clientSecret?: string;
    paymentIntentId?: string;
    reservationId?: string;
    reservation?: any;
    /** What Stripe will take, in `amountCurrency` — straight from the server. */
    amount?: number;
    amountCurrency?: string;
  }>({ open: false });

  const digitsOnly = (s: string) => (s || '').replace(/\D/g, '');
  const localDigitsAfterCC = (full: string, dialCode: string) => {
    const d = digitsOnly(full);
    return d.startsWith(dialCode) ? d.slice(dialCode.length) : d;
  };

  // Pre-fill contact fields from authenticated client profile
  useEffect(() => {
    if (!client) return;
    if (client.clientname) setFullName(client.clientname);
    if (client.email)      setEmail(client.email);
    if (client.phoneNumber) {
      const detected = detectDialCode(client.phoneNumber);
      setPhoneDialCode(detected);
      setPhoneNumber(client.phoneNumber);
    }
  }, [client]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      axios.get(`${BASE_URL}/api/client/activities/${id}`),
      axios.get(`${BASE_URL}/api/client/activities/${id}/slots`),
    ])
      .then(([a, s]) => {
        setActivity(a.data);
        setSlots(Array.isArray(s.data) ? s.data : []);
        if (!preState.selectedOptionId) {
          setSelectedOptionId(defaultOption(a.data)?._id || null);
        }
      })
      .catch(e => setError(e.response?.data?.message || 'Activité introuvable'))
      .finally(() => setLoading(false));
  }, [id]);

  // When activity loads and no date was pre-selected, jump to the next scheduled date
  useEffect(() => {
    if (!activity?.scheduleTemplate?.weeklyPattern?.length || preState.selectedDate) return;
    const scheduledDays = new Set(
      activity.scheduleTemplate.weeklyPattern
        .filter(p => p.times?.length > 0)
        .map(p => p.dayOfWeek)
    );
    if (scheduledDays.size === 0) return;
    const d = new Date();
    for (let i = 0; i < 14; i++) {
      if (scheduledDays.has(d.getDay())) {
        setSelectedDate(d.toISOString().slice(0, 10));
        return;
      }
      d.setDate(d.getDate() + 1);
    }
  }, [activity]); // eslint-disable-line

  const availableTimes = useMemo(() => {
    if (!activity?.scheduleTemplate?.weeklyPattern?.length) return [];
    const dow = new Date(selectedDate + 'T00:00:00').getDay();
    const pattern = activity.scheduleTemplate.weeklyPattern.find(p => p.dayOfWeek === dow);
    return pattern?.times || [];
  }, [activity, selectedDate]);

  useEffect(() => {
    if (availableTimes.length > 0 && !availableTimes.includes(selectedTime)) {
      setSelectedTime(availableTimes[0]);
    }
  }, [availableTimes]); // intentional: only re-run when available times change

  const selectedSlot = useMemo(
    () => slots.find(s =>
      s.date.slice(0, 10) === selectedDate &&
      s.startTime === selectedTime &&
      s.status === 'open'
    ) || null,
    [slots, selectedDate, selectedTime]
  );

  const packs = hasPacks(activity);
  const options = useMemo(() => activityOptions(activity), [activity]);
  const currentOption = useMemo(
    () => resolveOption(activity, selectedOptionId),
    [activity, selectedOptionId]
  );
  const addonCatalog = currentOption?.addons || activity?.addons || [];
  const selectedAddons = useMemo(
    () => addonCatalog.filter(a => a.required || selectedAddonNames.includes(a.name)),
    [addonCatalog, selectedAddonNames]
  );

  const unitPrice = useMemo(
    () => unitPriceFor(activity, { optionId: selectedOptionId, seats: participants, slotDate: selectedDate }),
    [activity, selectedOptionId, participants, selectedDate]
  );

  // Flat-priced (privatisation) pack info — null for per-person packs.
  const currentGp = useMemo(
    () => groupPackInfo(activity, selectedOptionId, selectedDate),
    [activity, selectedOptionId, selectedDate]
  );

  const totalPrice = useMemo(
    () => priceFor(activity, { optionId: selectedOptionId, adults: participants, selectedAddons, slotDate: selectedDate }),
    [activity, selectedOptionId, participants, selectedAddons, selectedDate]
  );

  const compareAt = useMemo(() => compareAtFor(activity, totalPrice), [activity, totalPrice]);
  const seasonNote = useMemo(() => seasonalLabel(activity, selectedDate), [activity, selectedDate]);

  // Allowed participant range for the selected pack (private/fixed packs lock the counter).
  const bounds = useMemo(() => participantBounds(activity, selectedOptionId), [activity, selectedOptionId]);
  useEffect(() => {
    setParticipants(p => Math.min(bounds.max, Math.max(bounds.min, p)));
  }, [bounds.min, bounds.max]);

  const fixedHint = bounds.fixed
    ? (t.fixedGroupHint || (isEn
        ? 'This option is set for {count} guest(s) — fixed group size.'
        : 'Formule prévue pour {count} personne(s) — nombre fixe.')).replace('{count}', String(bounds.min))
    : '';

  const toggleAddon = (name: string) =>
    setSelectedAddonNames(prev => prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]);

  // Validate the headcount against the SELECTED PACK's range (a private pack's
  // included max can differ from the activity-level group bounds).
  const groupOk = activity
    ? participants >= bounds.min && participants <= bounds.max
    : false;

  // Capacity disabled (2026-06-13) — no per-slot seat limit for launch
  // (see specs/modules/activities/availability-capacity.md).

  const canSubmit =
    !!activity &&
    !!selectedSlot &&
    participants > 0 &&
    groupOk &&
    fullName.trim() !== '' &&
    email.trim() !== '' &&
    (!activity.waiverRequired || waiverAccepted) &&
    !submitting;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !activity || !selectedSlot) return;
    // A reservation requires an account — gate behind the in-page auth modal
    // (no guest), then resume the booking once logged in.
    if (!isAuthenticated) {
      pendingActionRef.current = () => { createReservation(); };
      setAuthOpen(true);
      return;
    }
    createReservation();
  };

  const onAuthSuccess = () => {
    setAuthOpen(false);
    const fn = pendingActionRef.current;
    pendingActionRef.current = null;
    fn?.();
  };

  const createReservation = async () => {
    if (!activity || !selectedSlot) return;
    setSubmitting(true);
    try {
      const nameParts  = fullName.trim().split(' ');
      const firstName  = nameParts[0] || '';
      const lastName   = nameParts.slice(1).join(' ') || '';
      const participantsArr = Array.from({ length: participants }, (_, i) => ({
        name: i === 0 ? fullName : '',
        age: 30,
        isChild: false,
      }));

      const { data } = await axiosAuth.post('/api/client/activity-reservations', {
        activitySlotId: selectedSlot._id,
        selectedOptionId,
        participantCount: { adults: participants, children: 0 },
        participants: participantsArr,
        selectedAddons: selectedAddons.map(a => ({ name: a.name })),
        waiverAccepted,
        firstName,
        lastName,
        email,
        phoneNumber,
        country: 'Maroc',
        city: activity.city,
        // Charge currency. The server converts with the same margin-inclusive rate the
        // PaymentIntent uses, so the page never converts money locally for the charge.
        currency: effectiveCurrency,
      });

      const reservation = data?.reservation;
      const payment = data?.payment;

      // Free booking (promo wiped the total) → already confirmed, straight to success.
      if (payment?.zeroFee) {
        navigate(`${all_routes.activitiesBookingSuccess}/${reservation._id}`, {
          state: { reservation, activity },
        });
        return;
      }
      if (!payment?.clientSecret) {
        throw new Error('clientSecret manquant');
      }
      // Open the Stripe payment popup — client pays the full total now.
      setSubmitting(false);
      setPaymentModal({
        open: true,
        clientSecret: payment.clientSecret,
        paymentIntentId: payment.paymentIntentId,
        reservationId: reservation._id,
        reservation,
        // The popup must show the SERVER-quoted charge. Passing the MAD total here is
        // what used to make a euro-priced checkout open a dirham popup.
        amount: payment.amount,
        amountCurrency: payment.currency,
      });
    } catch (err: any) {
      // 503 = the FX rate is unavailable and the backend refused to guess a charge.
      // Its French message already tells the client to retry or pay in MAD.
      const msg = err.response?.data?.message || err.message;
      alert((tb.error || 'Erreur de réservation: ') + msg);
      setSubmitting(false);
    }
  };

  if (loading) return (
    <>
      <ActivityPrivatePageSEO title={isEn ? 'Complete your activity booking | Cardnd' : "Finaliser votre réservation d'activité | Cardnd"} />
      <div className="activity-checkout activity-checkout--loading">
        <p>{t.loading || 'Chargement...'}</p>
      </div>
    </>
  );
  if (error || !activity) return (
    <>
      <ActivityPrivatePageSEO title={isEn ? 'Activity booking unavailable | Cardnd' : "Réservation d'activité indisponible | Cardnd"} />
      <div className="activity-checkout activity-checkout--loading">
        <p>{error || (t.notFound || 'Activité introuvable')}</p>
      </div>
    </>
  );

  const heroImg = (activity.images || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0))[0];

  return (
    <div className="activity-checkout">
      <ActivityPrivatePageSEO title={isEn ? `Book ${activity.title} | Cardnd` : `Réserver ${activity.title} | Cardnd`} />
      <div className="activity-checkout__inner">

        <Link
          to={activityDetailPath(activity)}
          className="activity-checkout__back"
        >
          <i className="fas fa-chevron-left" />
          {isEn ? 'Back to Activity' : "Retour à l'activité"}
        </Link>

        <h1 className="activity-checkout__title">
          {isEn ? 'Complete your Booking' : 'Finaliser la Réservation'}
        </h1>

        <form onSubmit={handleSubmit}>
          <div className="activity-checkout__layout">

            {/* ── Left column ─────────────────────────────────────────── */}
            <div className="activity-checkout__left">

              {/* Card 1 — Date / Time / Participants */}
              <div className="activity-checkout__card">
                <h2 className="activity-checkout__card-title">
                  <i className="far fa-calendar activity-checkout__card-icon" />
                  {t.selectDate || 'Sélectionner la Date'} &amp; {t.selectTime || "Sélectionner l'Heure"}
                </h2>

                <div className="activity-checkout__row-2">
                  <div className="activity-checkout__field">
                    <label>{t.selectDate || 'Sélectionner la Date'} *</label>
                    <input
                      type="date"
                      className="activity-checkout__input"
                      value={selectedDate}
                      min={todayISO()}
                      onChange={e => setSelectedDate(e.target.value)}
                    />
                  </div>
                  <div className="activity-checkout__field">
                    <label>{t.selectTime || "Sélectionner l'Heure"}</label>
                    <select
                      className="activity-checkout__input"
                      value={selectedTime}
                      onChange={e => setSelectedTime(e.target.value)}
                    >
                      {availableTimes.length === 0
                        ? <option value="">—</option>
                        : availableTimes.map(time => (
                            <option key={time} value={time}>{time}</option>
                          ))}
                    </select>
                  </div>
                </div>

                <div className="activity-checkout__field" style={{ marginTop: 12 }}>
                  <label>{t.participantCount || 'Nombre de Participants'}</label>
                  <div
                    className={`activity-checkout__counter${bounds.fixed ? ' activity-checkout__counter--locked' : ''}`}
                    title={fixedHint || undefined}
                  >
                    <button
                      type="button"
                      onClick={() => setParticipants(p => Math.max(bounds.min, p - 1))}
                      disabled={bounds.fixed || participants <= bounds.min}
                    >−</button>
                    <span className="activity-checkout__counter-value">{participants}</span>
                    <button
                      type="button"
                      onClick={() => setParticipants(p => Math.min(bounds.max, p + 1))}
                      disabled={bounds.fixed || participants >= bounds.max}
                    >+</button>
                  </div>
                  {fixedHint && <p className="activity-checkout__counter-hint">{fixedHint}</p>}
                </div>

                {!groupOk && participants > 0 && (
                  <p className="activity-checkout__field-error">
                    {`Groupe de ${activity.groupSizeMin}–${activity.groupSizeMax} participants requis.`}
                  </p>
                )}
                {!selectedSlot && selectedTime && slots.length > 0 && (
                  <p className="activity-checkout__field-warn">
                    {isEn
                      ? 'No available slot for this date/time.'
                      : 'Aucun créneau disponible pour cette date/heure.'}
                  </p>
                )}
              </div>

              {/* Card 1b — Pack / option + add-ons */}
              {(packs || addonCatalog.length > 0) && (
                <div className="activity-checkout__card">
                  <h2 className="activity-checkout__card-title">
                    <i className="fas fa-layer-group activity-checkout__card-icon" />
                    {isEn ? 'Option & extras' : 'Formule & options'}
                  </h2>

                  {packs && (
                    <div className="activity-checkout__options">
                      {options.map(o => {
                        const active = String(o._id) === String(selectedOptionId);
                        const gp = groupPackInfo(activity, o._id, selectedDate);
                        const u = gp ? gp.price : unitPriceFor(activity, { optionId: o._id, seats: participants, slotDate: selectedDate });
                        return (
                          <button
                            type="button"
                            key={o._id}
                            className={`activity-checkout__option${active ? ' activity-checkout__option--active' : ''}`}
                            onClick={() => { setSelectedOptionId(o._id); setSelectedAddonNames([]); }}
                          >
                            <span className="activity-checkout__option-radio" aria-hidden="true" />
                            <span className="activity-checkout__option-main">
                              <span className="activity-checkout__option-name">{o.name}</span>
                              {o.description && (
                                <span className="activity-checkout__option-desc">{o.description}</span>
                              )}
                            </span>
                            <span className="activity-checkout__option-price">
                              {fmtPrice(u)}
                              <small>
                                {gp
                                  ? (isEn
                                      ? ` total${gp.maxIncluded ? ` · up to ${gp.maxIncluded}` : ''}`
                                      : ` total${gp.maxIncluded ? ` · jusqu'à ${gp.maxIncluded} pers` : ''}`)
                                  : `/${isEn ? 'pers' : 'pers'}`}
                              </small>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {addonCatalog.length > 0 && (
                    <div className="activity-checkout__addons">
                      {addonCatalog.map(a => {
                        const checked = a.required || selectedAddonNames.includes(a.name);
                        return (
                          <label key={a.name} className={`activity-checkout__addon${a.required ? ' activity-checkout__addon--required' : ''}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={a.required}
                              onChange={() => toggleAddon(a.name)}
                            />
                            <span className="activity-checkout__addon-main">
                              <span className="activity-checkout__addon-name">
                                {a.name}{a.required && <em> · {isEn ? 'included' : 'inclus'}</em>}
                              </span>
                              {a.description && <span className="activity-checkout__addon-desc">{a.description}</span>}
                            </span>
                            <span className="activity-checkout__addon-price">+{fmtPrice(a.price)}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Card 2 — Contact info */}
              <div className="activity-checkout__card">
                <h2 className="activity-checkout__card-title">
                  <i className="far fa-user activity-checkout__card-icon" />
                  {tb.leadInfo || 'Informations de Contact'}
                </h2>

                <div className="activity-checkout__row-2">
                  <div className="activity-checkout__field">
                    <label>{isEn ? 'Full Name' : 'Nom Complet'} *</label>
                    <input
                      className="activity-checkout__input"
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                      placeholder={isEn ? 'Your full name' : 'Votre nom complet'}
                      required
                    />
                  </div>
                  <div className="activity-checkout__field">
                    <label>{tb.email || 'Adresse Email'} *</label>
                    <input
                      type="email"
                      className="activity-checkout__input"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="email@example.com"
                      required
                    />
                  </div>
                </div>

                <div className="activity-checkout__field">
                  <label>{tb.phone || 'Numéro de Téléphone'}</label>
                  <div style={{ display: 'flex' }}>
                    <Select
                      options={phoneCountries.map(c => ({
                        value: c.iso,
                        dialCode: c.dialCode,
                        label: `${c.flag} +${c.dialCode}`,
                        name: c.name,
                      }))}
                      value={(() => {
                        const c = phoneCountries.find(c => c.dialCode === phoneDialCode);
                        return c ? { value: c.iso, dialCode: c.dialCode, label: `${c.flag} +${c.dialCode}`, name: c.name } : null;
                      })()}
                      onChange={(opt: any) => {
                        if (!opt) return;
                        const local = localDigitsAfterCC(phoneNumber, phoneDialCode);
                        setPhoneDialCode(opt.dialCode);
                        setPhoneNumber(opt.dialCode + local);
                      }}
                      filterOption={(option: any, input: string) =>
                        option.data.name.toLowerCase().includes(input.toLowerCase()) ||
                        option.data.dialCode.includes(input.replace('+', ''))
                      }
                      menuPortalTarget={document.body}
                      menuPosition="fixed"
                      isSearchable
                      styles={{
                        menuPortal: (base: any) => ({ ...base, zIndex: 1060 }),
                        container: (base: any) => ({ ...base, width: 110, flexShrink: 0 }),
                        control: (base: any) => ({
                          ...base,
                          border: '1px solid #ced4da',
                          borderRight: 0,
                          borderRadius: '6px 0 0 6px',
                          height: 40,
                          minHeight: 40,
                          fontSize: 14,
                          boxShadow: 'none',
                          '&:hover': { borderColor: '#ced4da' },
                          cursor: 'pointer',
                        }),
                        dropdownIndicator: (base: any) => ({ ...base, padding: '0 4px' }),
                        indicatorSeparator: () => ({ display: 'none' }),
                        singleValue: (base: any) => ({ ...base, fontSize: 14, overflow: 'visible', whiteSpace: 'nowrap' }),
                        valueContainer: (base: any) => ({ ...base, padding: '0 4px', flexWrap: 'nowrap' as const, overflow: 'visible' }),
                        option: (base: any, state: any) => ({
                          ...base,
                          fontSize: 13,
                          backgroundColor: state.isFocused ? '#f5f5f5' : '#fff',
                          color: '#212529',
                        }),
                      }}
                    />
                    <input
                      type="tel"
                      className="activity-checkout__input"
                      style={{ borderRadius: '0 6px 6px 0', borderLeft: 0, flex: 1, height: 40 }}
                      value={localDigitsAfterCC(phoneNumber, phoneDialCode)}
                      maxLength={10}
                      placeholder="612 345 678"
                      onChange={e => {
                        const local = digitsOnly(e.target.value).slice(0, 10);
                        setPhoneNumber(phoneDialCode + local);
                      }}
                    />
                  </div>
                </div>

                <div className="activity-checkout__field">
                  <label>{isEn ? 'Special Requests' : 'Demandes Spéciales'}</label>
                  <textarea
                    className="activity-checkout__textarea"
                    value={specialRequests}
                    onChange={e => setSpecialRequests(e.target.value)}
                    placeholder={isEn
                      ? 'Dietary requirements, accessibility, special occasions?'
                      : 'Régime alimentaire, accessibilité, ou occasions spéciales ?'}
                    rows={4}
                  />
                </div>
              </div>

              {/* Waiver */}
              {activity.waiverRequired && (
                <div className="activity-checkout__card">
                  <label className="activity-checkout__waiver">
                    <input
                      type="checkbox"
                      checked={waiverAccepted}
                      onChange={e => setWaiverAccepted(e.target.checked)}
                    />
                    <span>{tb.waiverText || "J'accepte la décharge de responsabilité pour cette activité."}</span>
                  </label>
                </div>
              )}

              {/* Card 3 — Promo code */}
              <div className="activity-checkout__card activity-checkout__card--promo">
                <h2 className="activity-checkout__card-title">
                  <i className="fas fa-tag activity-checkout__card-icon" />
                  {isEn ? 'Have a Promo Code?' : 'Vous avez un code promo ?'}
                </h2>
                <div className="activity-checkout__promo-row">
                  <input
                    className="activity-checkout__input activity-checkout__promo-input"
                    value={promoCode}
                    onChange={e => setPromoCode(e.target.value.toUpperCase())}
                    placeholder={isEn ? 'ENTER PROMO CODE' : 'ENTREZ LE CODE PROMO'}
                  />
                  <button type="button" className="activity-checkout__promo-btn">
                    {isEn ? 'Apply' : 'Appliquer'}
                  </button>
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                className="activity-checkout__submit-btn"
                disabled={!canSubmit}
              >
                {submitting
                  ? (tb.submitting || 'Envoi en cours…')
                  : (tb.proceedToPayment || 'Procéder au paiement')}
              </button>
            </div>

            {/* ── Right column — summary ───────────────────────────────── */}
            <aside className="activity-checkout__summary">
              <h3 className="activity-checkout__summary-title">
                {isEn ? 'Booking Summary' : 'Résumé de la Réservation'}
              </h3>

              <div className="activity-checkout__summary-activity">
                {heroImg
                  ? <img src={resolveActivityImg(heroImg.url)} alt={activityImageAlt(activity, heroImg)} className="activity-checkout__summary-img" />
                  : <div className="activity-checkout__summary-img-placeholder" />}
                <div>
                  <p className="activity-checkout__summary-act-name">{activity.title}</p>
                  <p className="activity-checkout__summary-act-loc">
                    <i className="fas fa-location-dot" /> {activity.city}
                  </p>
                </div>
              </div>

              <div className="activity-checkout__summary-divider" />

              <div className="activity-checkout__summary-row">
                <span className="activity-checkout__summary-row-label">
                  <i className="far fa-calendar" /> {t.selectDate || 'Date'}
                </span>
                <span className="activity-checkout__summary-row-value">{selectedDate}</span>
              </div>
              <div className="activity-checkout__summary-row">
                <span className="activity-checkout__summary-row-label">
                  <i className="far fa-clock" /> {t.selectTime || 'Heure'}
                </span>
                <span className="activity-checkout__summary-row-value">{selectedTime || '—'}</span>
              </div>
              <div className="activity-checkout__summary-row">
                <span className="activity-checkout__summary-row-label">
                  <i className="fas fa-users" /> {isEn ? 'Participants' : 'Participants'}
                </span>
                <span className="activity-checkout__summary-row-value">{participants}</span>
              </div>

              <div className="activity-checkout__summary-divider" />

              {currentOption && (
                <div className="activity-checkout__summary-row">
                  <span className="activity-checkout__summary-row-label">
                    <i className="fas fa-layer-group" /> {isEn ? 'Option' : 'Formule'}
                  </span>
                  <span className="activity-checkout__summary-row-value">{currentOption.name}</span>
                </div>
              )}

              {currentGp ? (
                <div className="activity-checkout__summary-row">
                  <span className="activity-checkout__summary-row-label">
                    {isEn
                      ? `Private — group price (${participants} guest${participants > 1 ? 's' : ''})`
                      : `Formule privée — prix de groupe (${participants} pers.)`}
                  </span>
                  <span className="activity-checkout__summary-row-value">{fmtPrice(currentGp.price)}</span>
                </div>
              ) : (packs || activity.pricingModel === 'per_person') && (
                <div className="activity-checkout__summary-row">
                  <span className="activity-checkout__summary-row-label">
                    {fmtPrice(unitPrice)} × {participants}
                  </span>
                  <span className="activity-checkout__summary-row-value">{fmtPrice(unitPrice * participants)}</span>
                </div>
              )}

              {selectedAddons.map(a => (
                <div className="activity-checkout__summary-row" key={a.name}>
                  <span className="activity-checkout__summary-row-label">+ {a.name}</span>
                  <span className="activity-checkout__summary-row-value">{fmtPrice(a.price)}</span>
                </div>
              ))}

              <div className="activity-checkout__summary-total">
                <span>Total</span>
                <span className="activity-checkout__total-prices">
                  {compareAt && <span className="activity-checkout__old-price">{fmtPrice(compareAt)}</span>}
                  {fmtPrice(totalPrice)}
                </span>
              </div>

              {seasonNote && (
                <p className="activity-checkout__season-note">
                  <i className="far fa-calendar-check" /> {seasonNote}
                </p>
              )}

              <p className="activity-checkout__summary-cancel">
                <i className="far fa-check-circle" />
                {t.freeCancellation || "Annulation gratuite jusqu'à 24h avant"}
              </p>
            </aside>
          </div>
        </form>
      </div>

      <ActivityAuthModal
        show={authOpen}
        onHide={() => { setAuthOpen(false); pendingActionRef.current = null; }}
        onSuccess={onAuthSuccess}
      />

      {/* Online payment popup (Stripe) — full total paid now */}
      <PaymentModal
        open={paymentModal.open}
        clientSecret={paymentModal.clientSecret}
        paymentIntentId={paymentModal.paymentIntentId}
        amountOnline={paymentModal.amount ?? totalPrice}
        amountCurrency={paymentModal.amountCurrency}
        totalPrice={totalPrice}
        carLabel={activity?.title}
        policyText={t.freeCancellation || "Annulation gratuite jusqu'à 24h avant l'expérience — remboursement intégral."}
        onClose={() => setPaymentModal({ open: false })}
        onPaid={() => {
          const resv = paymentModal.reservation;
          const rid = paymentModal.reservationId;
          setPaymentModal({ open: false });
          navigate(`${all_routes.activitiesBookingSuccess}/${rid}`, {
            state: { reservation: { ...resv, status: 'confirmed', paymentMethod: 'online_payment' }, activity },
          });
        }}
      />
    </div>
  );
};

export default ActivityBookingCheckout;
