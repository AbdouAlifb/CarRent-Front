import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import axiosAuth from '../../core/services/axiosInstance';
import { all_routes } from '../router/all_routes';
import VehicleCrossSellRow from './VehicleCrossSellRow';
import { resolveActivityImg } from './activityImgUtils';
import { useCurrency } from '../../core/context/CurrencyContext';
import './activities.css';

const fmtDateLong = (dateStr?: string) => {
  if (!dateStr) return '—';
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('fr-FR', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  });
};


function buildIcsFile(opts: {
  title: string; description?: string; location?: string;
  startDate: string; startTime: string; endTime: string;
}) {
  const [y, m, d] = opts.startDate.slice(0, 10).split('-');
  const ds    = `${y}${m}${d}`;
  const start = `${ds}T${opts.startTime.replace(':', '')}00`;
  const end   = `${ds}T${opts.endTime.replace(':', '')}00`;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CARDND//Activities//FR',
    'BEGIN:VEVENT',
    `DTSTART:${start}`, `DTEND:${end}`, `SUMMARY:${opts.title}`,
    opts.description ? `DESCRIPTION:${opts.description}` : '',
    opts.location    ? `LOCATION:${opts.location}` : '',
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
}

const ActivityBookingSuccess: React.FC = () => {
  const { fmtPrice } = useCurrency();
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate  = useNavigate();

  const sessionKey = `act-booking-${id}`;
  const stateData  = (location.state as any) || {};
  const cachedRaw  = sessionStorage.getItem(sessionKey);
  const cached     = cachedRaw ? JSON.parse(cachedRaw) : null;
  const initRes    = stateData.reservation || cached?.reservation || null;
  const initAct    = stateData.activity    || cached?.activity    || null;

  const [reservation, setReservation] = useState<any>(initRes);
  const [activity,    setActivity]    = useState<any>(initAct);
  const [loading,     setLoading]     = useState(!initRes);
  const [showBackModal, setShowBackModal] = useState(false);

  useEffect(() => {
    if (reservation) {
      sessionStorage.setItem(sessionKey, JSON.stringify({ reservation, activity }));
    }
  }, [reservation, activity, sessionKey]);

  useEffect(() => {
    if (reservation || !id) { setLoading(false); return; }
    axiosAuth.get(`/api/client/activity-reservations/${id}`)
      .then(r => { setReservation(r.data); setActivity(r.data.activity); })
      .catch(() => { /* fallback — show not-found */ })
      .finally(() => setLoading(false));
  }, [id, reservation]);

  // Block back navigation — push a dummy state so the first "back" press triggers popstate
  useEffect(() => {
    window.history.pushState(null, '', window.location.href);
    const onPopState = () => setShowBackModal(true);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (loading) {
    return (
      <div className="act-succ__loading">
        <div className="act-succ__spinner" />
      </div>
    );
  }

  if (!reservation) {
    return (
      <div className="act-succ__notfound">
        <div className="act-succ__notfound-icon"><i className="fas fa-ticket-alt" /></div>
        <h2>Réservation introuvable</h2>
        <p>Nous n&apos;avons pas trouvé cette réservation. Consultez votre historique.</p>
        <Link to={all_routes.userreservations} className="act-succ__notfound-btn">
          Voir mes réservations
        </Link>
      </div>
    );
  }

  const slotDate  = reservation.activityDetails?.slotDate;
  const slotStart = reservation.activityDetails?.slotStartTime;
  const slotEnd   = reservation.activityDetails?.slotEndTime;
  const adults    = reservation.activityDetails?.participantCount?.adults   || 0;
  const children  = reservation.activityDetails?.participantCount?.children || 0;
  const meetingAddress = activity?.meetingPoint?.address;
  const heroImg        = (activity?.images || []).slice().sort((a: any, b: any) => (a.order || 0) - (b.order || 0))[0];
  const refId          = String(reservation._id).slice(-8).toUpperCase();
  const city           = activity?.city || '';

  const downloadIcs = () => {
    if (!slotDate || !slotStart || !slotEnd) return;
    const ics = buildIcsFile({
      title:       activity?.title || 'Réservation activité CARDND',
      description: `Réservation #${reservation._id}`,
      location:    meetingAddress || city,
      startDate: slotDate, startTime: slotStart, endTime: slotEnd,
    });
    const blob = new Blob([ics], { type: 'text/calendar' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `cardnd-${refId}.ics`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="act-succ">

      {/* ── 1. Header banner ─────────────────────────────────────────────── */}
      <div className="act-succ__header-wrap">
        <div className="act-succ__header">
          <div className="act-succ__header-left">
            <div className="act-succ__check-circle">
              <i className="fas fa-check" />
            </div>
            <div>
              <p className="act-succ__confirmed-label">RÉSERVATION CONFIRMÉE</p>
              <h1 className="act-succ__headline">
                À vous l&apos;aventure{reservation.firstName ? `, ${reservation.firstName}` : ''}.
              </h1>
              {reservation.email && (
                <p className="act-succ__email-line">
                  Confirmation envoyée à <strong>{reservation.email}</strong>
                </p>
              )}
            </div>
          </div>
          <div className="act-succ__header-right">
          </div>
        </div>
      </div>

      <div className="act-succ__body">

        {/* ── 2. Experience card ───────────────────────────────────────────── */}
        <div className="act-succ__exp-card">

          {/* Left — image with overlays */}
          <div className="act-succ__img-col">
            {heroImg?.url
              ? <img src={resolveActivityImg(heroImg.url)} alt={activity?.title} className="act-succ__img" />
              : <div className="act-succ__img act-succ__img--placeholder" />}
            <div className="act-succ__img-footer">
              {city && (
                <span className="act-succ__img-city">
                  <i className="fas fa-location-dot" /> {city.toUpperCase()}
                </span>
              )}
              <p className="act-succ__img-title">{activity?.title}</p>
            </div>
          </div>

          {/* Middle — details */}
          <div className="act-succ__detail-col">
            <p className="act-succ__exp-label">VOTRE EXPÉRIENCE</p>
            <div className="act-succ__detail-grid">
              <div className="act-succ__detail-item">
                <span className="act-succ__detail-key">
                  <i className="far fa-calendar-alt" /> DATE
                </span>
                <span className="act-succ__detail-val">{fmtDateLong(slotDate)}</span>
              </div>
              <div className="act-succ__detail-item">
                <span className="act-succ__detail-key">
                  <i className="far fa-clock" /> HORAIRE
                </span>
                <span className="act-succ__detail-val">
                  {slotStart || '—'}{slotEnd ? ` – ${slotEnd}` : ''}
                </span>
              </div>
              <div className="act-succ__detail-item">
                <span className="act-succ__detail-key">
                  <i className="fas fa-users" /> PARTICIPANTS
                </span>
                <span className="act-succ__detail-val">
                  {adults} adulte{adults > 1 ? 's' : ''}
                  {children > 0 ? ` + ${children} enfant${children > 1 ? 's' : ''}` : ''}
                </span>
              </div>
              <div className="act-succ__detail-item">
                <span className="act-succ__detail-key">
                  <i className="fas fa-map-pin" /> POINT DE RDV
                </span>
                <span className="act-succ__detail-val">{meetingAddress || city || '—'}</span>
              </div>
            </div>
          </div>

          {/* Right — total + action buttons */}
          <div className="act-succ__action-col">
            <p className="act-succ__total-label">TOTAL PAYÉ</p>
            <p className="act-succ__total-amount">{fmtPrice(reservation.totalPrice || 0)}</p>
            <p className="act-succ__payment-line">
              {reservation.paymentMethod === 'online_payment'
                ? 'Paiement en ligne · payé'
                : 'Paiement à l’arrivée'}
            </p>
            <div className="act-succ__btns">
              <button type="button" className="act-succ__btn act-succ__btn--calendar" onClick={downloadIcs}>
                <i className="far fa-calendar-plus" /> Ajouter au calendrier
              </button>
              <button type="button" className="act-succ__btn act-succ__btn--outline" disabled>
                <i className="far fa-envelope" /> Renvoyer l&apos;e-mail
              </button>
            </div>
            <p className="act-succ__cancel-note">
              Annulation gratuite jusqu&apos;à 24h avant l&apos;expérience.
            </p>
          </div>
        </div>

        {/* ── 3. Vehicle cross-sell ─────────────────────────────────────────── */}
        <div className="act-succ__crosssell-section">
          <div className="act-succ__crosssell-header">
            <div>
              <p className="act-succ__crosssell-label">POUR ALLER PLUS LOIN</p>
              <h2 className="act-succ__crosssell-title">
                Une voiture pour vous rendre au décollage&nbsp;?
              </h2>
              <p className="act-succ__crosssell-sub">
                Le rendez-vous est à 30 min du centre — voici des options pratiques près de votre hôtel.
              </p>
            </div>
            <Link
              to={`/listings/listing-grid${city ? `?city=${encodeURIComponent(city)}` : ''}`}
              className="act-succ__crosssell-more"
            >
              Toutes les voitures{city ? ` à ${city}` : ''} →
            </Link>
          </div>
          <VehicleCrossSellRow city={city || undefined} />
        </div>

        {/* ── 4. Promo banner ──────────────────────────────────────────────── */}
        <div className="act-succ__promo">
          <div className="act-succ__promo-left">
            <div className="act-succ__promo-icon">
              <i className="fas fa-wand-magic-sparkles" />
            </div>
            <div>
              <p className="act-succ__promo-text">
                -10% sur votre voiture avec le code{' '}
                <span className="act-succ__promo-code">EXPERIENCE10</span>
              </p>
              <p className="act-succ__promo-valid">
                Valable 7 jours sur tous les véhicules{city ? ` à ${city}` : ''}.
              </p>
            </div>
          </div>
          <Link
            to={`/listings/listing-grid${city ? `?city=${encodeURIComponent(city)}` : ''}`}
            className="act-succ__promo-cta"
          >
            Réserver une voiture
          </Link>
        </div>

      </div>

      {/* ── Back navigation guard modal ──────────────────────────────────── */}
      {showBackModal && (
        <div className="act-succ__back-overlay" onClick={() => {
          window.history.pushState(null, '', window.location.href);
          setShowBackModal(false);
        }}>
          <div className="act-succ__back-modal" onClick={e => e.stopPropagation()}>
            <div className="act-succ__back-modal-icon">
              <i className="fas fa-house" />
            </div>
            <h3 className="act-succ__back-modal-title">Quitter cette page ?</h3>
            <p className="act-succ__back-modal-body">
              Votre réservation est bien confirmée. Si vous revenez en arrière, vous pourriez accidentellement en créer une nouvelle.
            </p>
            <div className="act-succ__back-modal-btns">
              <button
                type="button"
                className="act-succ__back-modal-btn act-succ__back-modal-btn--home"
                onClick={() => navigate(all_routes.homeOne)}
              >
                <i className="fas fa-house" /> Aller à l&apos;accueil
              </button>
              <button
                type="button"
                className="act-succ__back-modal-btn act-succ__back-modal-btn--stay"
                onClick={() => {
                  window.history.pushState(null, '', window.location.href);
                  setShowBackModal(false);
                }}
              >
                Rester sur cette page
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default ActivityBookingSuccess;
