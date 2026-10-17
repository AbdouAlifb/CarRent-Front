import ActivityEligibilityRequest from './ActivityEligibilityRequest';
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
import { optionTimes, activityOptions, defaultOption, hasPacks, participantBounds, resolveOption, seasonalLabel } from './activityPricing';
import { optionPrice } from './activityQuote';
import ActivityPickupPicker, { PickupChoice } from './ActivityPickupPicker';
import { cancelPolicyFull, cancelPolicyShort } from './activityPolicy';
import { useActivityQuote } from './useActivityQuote';
import Select from 'react-select';
import { phoneCountries, detectDialCode } from '../../core/data/phoneCountries';
import { useCurrency } from '../../core/context/CurrencyContext';
import PaymentModal from '../booking/PaymentModal';
import ActivityAuthModal from './ActivityAuthModal';
import { ActivityPrivatePageSEO } from './ActivitySEO';
import { activityDetailPath } from './activityRouteUtils';
import { ActivitySupplierContent, BookingQuestions } from './ActivitySupplierContent';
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
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [eligibility, setEligibility] = useState<{requested:boolean;grantId:string|null}>({requested:false,grantId:null});
  const [bookingAnswers, setBookingAnswers] = useState<Record<string,string>>({});
  const [physicalText, setPhysicalText] = useState<Record<string,string>>({});
  const [driverAgesText, setDriverAgesText] = useState('');
  const [passengerAgesText, setPassengerAgesText] = useState('');
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(preState.selectedOptionId || null);
  const [selectedAddonNames, setSelectedAddonNames] = useState<string[]>([]);
  const [pickupChoice, setPickupChoice] = useState<PickupChoice | null>(null);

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

  const availableTimes = useMemo(() => optionTimes(activity, selectedOptionId, selectedDate), [activity, selectedOptionId, selectedDate]);

  useEffect(() => {
    if (availableTimes.length > 0 && !availableTimes.includes(selectedTime)) {
      setSelectedTime(availableTimes[0]);
    }
  }, [availableTimes]); // intentional: only re-run when available times change

  const selectedSlot = useMemo(
    () => slots.find(s =>
      s.date.slice(0, 10) === selectedDate &&
      s.startTime === selectedTime &&
      s.status === 'open' && (!s.optionId || String(s.optionId) === String(selectedOptionId))
    ) || null,
    [slots, selectedDate, selectedTime, selectedOptionId]
  );

  const packs = hasPacks(activity);
  const options = useMemo(() => activityOptions(activity), [activity]);
  const currentOption = useMemo(
    () => resolveOption(activity, selectedOptionId),
    [activity, selectedOptionId]
  );
  const supplierText = t.supplier || {};
  const ageNumbers = (text: string) => text.trim() ? text.split(',').map(x => Number(x.trim())) : [];
  const allocation = { driverAges: ageNumbers(driverAgesText), passengerAges: ageNumbers(passengerAgesText) };
  const questionsOk = (currentOption?.bookingQuestions || []).every(q => !q.required || !!bookingAnswers[q.key]?.trim());
  const allocationOk = !currentOption?.vehicleAllocation?.enabled || (allocation.driverAges.length > 0 && allocation.driverAges.length + allocation.passengerAges.length === participants + children + infants && [...allocation.driverAges, ...allocation.passengerAges].every(n => Number.isInteger(n) && n >= 0 && n <= 120));
  const addonCatalog = currentOption?.addons || activity?.addons || [];

  // A pickup option needs an address before it can be booked at all — the server
  // refuses the reservation with 422 `pickup_required` otherwise, and the pickup
  // place's surcharge is part of the price the quote returns.
  const pickupConfig = currentOption?.meetingMode === 'pickup' ? currentOption.pickup : null;
  // Switching pack must drop a point that belonged to the previous one.
  useEffect(() => { setPickupChoice(null); setBookingAnswers({}); setDriverAgesText(''); setPassengerAgesText(''); }, [selectedOptionId]);
  const selectedAddons = useMemo(
    () => addonCatalog.filter(a => a.required || selectedAddonNames.includes(a.name)),
    [addonCatalog, selectedAddonNames]
  );

  // The price is the SERVER's (B12.4). The storefront used to recompute it from the
  // activity document, which is how a displayed total could drift from the charged one
  // whenever a tier or a commission rule changed on the backend alone.
  const { quote, loading: quoteLoading, error: quoteError } = useActivityQuote(id, {
    optionId: selectedOptionId,
    slotId: selectedSlot?._id ?? null,
    date: selectedDate, startTime: selectedTime,
    participants, children, infants,
    eligibilityGrantId: eligibility.grantId,
    selectedAddonNames: selectedAddons.map(a => a.name),
    pickup: pickupChoice,
  }, !!activity && (!eligibility.requested || !!eligibility.grantId));

  const totalPrice = quote?.total ?? null;
  const compareAt = quote?.compareAt ?? null;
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
    ? participants + children + infants >= bounds.min && participants + children + infants <= bounds.max
    : false;

  // Capacity disabled (2026-06-13) — no per-slot seat limit for launch
  // (see specs/modules/activities/availability-capacity.md).

  const canSubmit =
    !!activity &&
    !!selectedSlot &&
    participants > 0 &&
    groupOk && questionsOk && allocationOk &&
    fullName.trim() !== '' &&
    email.trim() !== '' &&
    (!activity.waiverRequired || waiverAccepted) &&
    // No quote ⇒ no price the server agreed to ⇒ nothing to charge (B12.4).
    (!eligibility.requested || !!eligibility.grantId) && !!quote && quote.bookable && !quoteLoading &&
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
        participantCount: { adults: participants, children, infants },
        eligibilityGrantId: eligibility.grantId,
        bookingAnswers,
        vehicleAllocation: allocation,
        physicalDetails: Object.fromEntries(Object.entries(physicalText).map(([key,value]) => [key, ageNumbers(value)])),
        participants: participantsArr,
        selectedAddons: selectedAddons.map(a => ({ name: a.name })),
        ...(pickupChoice ? { pickup: pickupChoice } : {}),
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

      // Free booking (promo wiped the total) → nothing to charge, but the organiser
      // still confirms it; the success page shows the awaiting-confirmation variant.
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
                  <label>{supplierText.adults}</label>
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

                {[{ label: supplierText.children, value: children, change: setChildren }, { label: supplierText.infants, value: infants, change: setInfants }].map(c => <div key={c.label} className="activity-checkout__field">
                  <label>{c.label}</label><div className="activity-checkout__counter"><button type="button" disabled={c.value <= 0} onClick={() => c.change(v => Math.max(0,v-1))}>−</button><span>{c.value}</span><button type="button" disabled={participants + children + infants >= bounds.max} onClick={() => c.change(v => v+1)}>+</button></div>
                </div>)}
                <ActivityEligibilityRequest activityId={id} option={currentOption} date={selectedDate} participantCount={{adults:participants,children,infants}} onChange={setEligibility} authenticated={isAuthenticated} onLogin={() => setAuthOpen(true)} />
                <BookingQuestions option={currentOption} answers={bookingAnswers} onChange={(key,value) => setBookingAnswers(a => ({ ...a, [key]: value }))} />
                {currentOption?.vehicleAllocation?.enabled && <>
                  <p>{currentOption.vehicleAllocation.instructions}</p>
                  <div className="activity-checkout__field"><label>{supplierText.driverAges}</label><input value={driverAgesText} onChange={e => setDriverAgesText(e.target.value)} placeholder="30, 25" /></div>
                  <div className="activity-checkout__field"><label>{supplierText.passengerAges}</label><input value={passengerAgesText} onChange={e => setPassengerAgesText(e.target.value)} placeholder="12, 8" /></div>
                  <p>{supplierText.allocationHelp}</p>
                </>}
                {(currentOption?.requirements?.minAge != null || currentOption?.requirements?.requireAdultCompanion || currentOption?.eligibilityPolicy?.enabled) && <div className="activity-checkout__field"><label>{supplierText.ages}</label><input required value={physicalText.ages || ''} onChange={e => setPhysicalText(p => ({ ...p, ages: e.target.value }))} /></div>}
                {currentOption?.requirements?.minHeightCm != null && <div className="activity-checkout__field"><label>{supplierText.heights}</label><input required value={physicalText.heightsCm || ''} onChange={e => setPhysicalText(p => ({ ...p, heightsCm: e.target.value }))} /></div>}
                {currentOption?.requirements?.approvalAboveWeightKg != null && <div className="activity-checkout__field"><label>{supplierText.weights}</label><input required value={physicalText.weightsKg || ''} onChange={e => setPhysicalText(p => ({ ...p, weightsKg: e.target.value }))} /><p>{supplierText.providerReview}</p></div>}
                <ActivitySupplierContent activity={activity} option={currentOption} />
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
                        const op = optionPrice(activity, o._id);
                        const gp = op.basis === 'per_group';
                        const u = op.amount;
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
                              {u == null ? '—' : fmtPrice(u)}
                              <small>
                                {gp
                                  ? (isEn
                                      ? ` total${op.included ? ` · up to ${op.included}` : ''}`
                                      : ` total${op.included ? ` · jusqu'à ${op.included} pers` : ''}`)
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

                  {pickupConfig && (
                    <ActivityPickupPicker
                      pickup={pickupConfig}
                      value={pickupChoice}
                      onChange={setPickupChoice}
                      fmtPrice={fmtPrice}
                      isEn={isEn}
                    />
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
                <span className="activity-checkout__summary-row-value">{participants + children + infants}</span>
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

              {(quote?.lines || []).map((line, i) => (
                <div className="activity-checkout__summary-row" key={`${line.kind}-${line.label}-${i}`}>
                  <span className="activity-checkout__summary-row-label">
                    {line.kind === 'addon' ? `+ ${line.label}` : line.label}
                    {line.kind !== 'addon' && !line.freeCount && line.quantity > 1 && ` — ${fmtPrice(line.unit)} × ${line.quantity}`}
                  </span>
                  <span className="activity-checkout__summary-row-value">{fmtPrice(line.amount)}</span>
                </div>
              ))}

              <div className="activity-checkout__summary-total">
                <span>Total</span>
                <span className="activity-checkout__total-prices">
                  {compareAt && <span className="activity-checkout__old-price">{fmtPrice(compareAt)}</span>}
                  {totalPrice == null
                    ? (quoteLoading ? '…' : '—')
                    : fmtPrice(totalPrice)}
                </span>
              </div>

              {quoteError && (
                <p className="activity-checkout__season-note" role="alert">
                  <i className="fas fa-exclamation-circle" /> {quoteError}
                </p>
              )}

              {/* A disabled pay button with no reason beside it is the worst version of
                  this. The server says what blocks the booking; print it. */}
              {!quoteError && quote && !quote.bookable && (
                <p className="activity-checkout__season-note" role="alert">
                  <i className="fas fa-circle-info" />{' '}
                  {quote.blockedBy === 'pickup_required'
                    ? (isEn
                        ? 'Choose your pickup point to continue.'
                        : 'Choisissez votre point de prise en charge pour continuer.')
                    : (isEn
                        ? 'Bookings for this departure are closed.'
                        : 'Les réservations pour ce départ sont closes.')}
                </p>
              )}

              {seasonNote && (
                <p className="activity-checkout__season-note">
                  <i className="far fa-calendar-check" /> {seasonNote}
                </p>
              )}

              {activity?.cancellationPolicy && (
                <p className="activity-checkout__summary-cancel">
                  <i className="far fa-check-circle" />
                  {cancelPolicyShort(activity.cancellationTerms?.fullRefundHoursBefore != null ? activity.cancellationTerms : activity.cancellationPolicy, isEn)}
                </p>
              )}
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
        amountOnline={paymentModal.amount ?? totalPrice ?? 0}
        amountCurrency={paymentModal.amountCurrency}
        totalPrice={totalPrice ?? 0}
        carLabel={activity?.title}
        policyText={cancelPolicyFull(activity?.cancellationTerms?.fullRefundHoursBefore != null ? activity.cancellationTerms : activity?.cancellationPolicy, isEn) || ''}
        onClose={() => setPaymentModal({ open: false })}
        onPaid={() => {
          const resv = paymentModal.reservation;
          const rid = paymentModal.reservationId;
          setPaymentModal({ open: false });
          // Paying only AUTHORISES the card (hold): the organiser still has to confirm,
          // and that confirmation is what captures. Never claim 'confirmed' here — the
          // success page reads this status to decide what it promises the client.
          navigate(`${all_routes.activitiesBookingSuccess}/${rid}`, {
            state: {
              reservation: {
                ...resv,
                status: 'pending',
                paymentMethod: 'online_payment',
                payment: { ...(resv?.payment || {}), status: 'requires_capture' },
              },
              activity,
            },
          });
        }}
      />
    </div>
  );
};

export default ActivityBookingCheckout;
