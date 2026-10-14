import { ProviderTicketsPanel, PostBookingContacts } from './ActivitySupplierContent';
import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import axiosAuth from '../../core/services/axiosInstance';
import { all_routes } from '../router/all_routes';
import VehicleCrossSellRow from './VehicleCrossSellRow';
import ActivityCrossSell from './ActivityCrossSell';
import { activityImageAlt, resolveActivityImg } from './activityImgUtils';
import { useCurrency } from '../../core/context/CurrencyContext';
import { formatAmount } from '../../core/utils/currencyFormat';
import { ActivityPrivatePageSEO } from './ActivitySEO';
import './activities.css';

const fmtDateLong = (dateStr?: string) => {
  if (!dateStr) return '—';
  // slotDate arrives either as a bare YYYY-MM-DD (navigation state) or a full
  // ISO string (API re-fetch) — keep only the day part, pin to noon to dodge TZ.
  const day = String(dateStr).slice(0, 10);
  const d = new Date(day + 'T12:00:00');
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit', month: 'long', year: 'numeric',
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

/* Voucher issued by the backend at payment finalize (activityVoucherService):
 * reservation.voucher = { code, pin, qrToken, issuedAt }. The QR encodes the
 * signed qrToken the activity manager scans on arrival. */

/**
 * The total to display: what the card was actually billed when the booking carries a
 * succeeded payment stamp (`payment.amount` is denominated in `payment.currency`),
 * otherwise the MAD total converted live. Using `fmtPrice(totalPrice)` unconditionally
 * would re-convert at today's rate and drift from the receipt the client just got.
 */
const paidLabel = (reservation: any, fmtPrice: (mad: number) => string): string => {
  const p = reservation?.payment;
  const amount = Number(p?.amount);
  // A hold shows the same figure: it is exactly what will be captured on confirmation.
  if (['succeeded', 'requires_capture'].includes(p?.status) && Number.isFinite(amount) && amount > 0) {
    return formatAmount(amount, String(p.currency || 'MAD'));
  }
  return fmtPrice(reservation?.totalPrice || 0);
};

/**
 * Has the organiser confirmed yet?
 *
 * Activities became hold-then-capture on 2026-08-30: paying places an AUTHORISATION on
 * the card and the booking waits at `pending` until the organiser confirms in their
 * dashboard, which is what captures the money and issues the voucher. Until then this
 * page must promise nothing — no "confirmée", no voucher, no charge.
 */
const isAwaitingConfirmation = (reservation: any): boolean =>
  reservation?.status === 'pending' || reservation?.payment?.status === 'requires_capture';

const ActivityBookingSuccess: React.FC = () => {
  const { fmtPrice } = useCurrency();
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();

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
  const [copied,      setCopied]      = useState(false);

  useEffect(() => {
    if (reservation) {
      sessionStorage.setItem(sessionKey, JSON.stringify({ reservation, activity }));
    }
  }, [reservation, activity, sessionKey]);

  const refetchedRef = useRef(false);
  useEffect(() => {
    // Re-fetch when the voucher is missing: the reservation passed through
    // navigation state was created BEFORE payment, and the voucher (code/PIN/QR)
    // is only issued at payment finalize. One shot — never loop.
    if (!id || refetchedRef.current) { setLoading(false); return; }
    refetchedRef.current = true;
    axiosAuth.get(`/api/client/activity-reservations/${id}`)
      .then(r => {
        setReservation(r.data);
        if (r.data.activity && typeof r.data.activity === 'object') setActivity(r.data.activity);
      })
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
      <>
        <ActivityPrivatePageSEO title="Confirmation de réservation | Cardnd" />
        <div className="act-succ__loading">
          <div className="act-succ__spinner" />
        </div>
      </>
    );
  }

  if (!reservation) {
    return (
      <>
        <ActivityPrivatePageSEO title="Réservation introuvable | Cardnd" />
        <div className="act-succ__notfound">
          <div className="act-succ__notfound-icon"><i className="fas fa-ticket-alt" /></div>
          <h2>Réservation introuvable</h2>
          <p>Nous n&apos;avons pas trouvé cette réservation. Consultez votre historique.</p>
          <Link to={all_routes.userreservations} className="act-succ__notfound-btn">
            Voir mes réservations
          </Link>
        </div>
      </>
    );
  }

  const slotDate  = reservation.activityDetails?.slotDate;
  const slotStart = reservation.activityDetails?.slotStartTime;
  const slotEnd   = reservation.activityDetails?.slotEndTime;
  const adults    = reservation.activityDetails?.participantCount?.adults   || 0;
  const children  = reservation.activityDetails?.participantCount?.children || 0;
  const meetingAddress = activity?.meetingPoint?.address;
  const heroImg   = (activity?.images || []).slice().sort((a: any, b: any) => (a.order || 0) - (b.order || 0))[0];
  const refId     = String(reservation._id).slice(-8).toUpperCase();
  const city      = activity?.city || '';

  // Waiting on the organiser: money held, no voucher yet, nothing charged.
  const awaitingConfirmation = isAwaitingConfirmation(reservation);

  // Real voucher from the backend (issued when the organiser confirms and the hold is
  // captured). Legacy bookings made before the voucher rollout have none — degrade
  // gracefully.
  const voucher   = reservation.voucher?.code ? reservation.voucher : null;
  const bookingId = voucher?.code || `CRD-EX-${refId}`;
  const pinCode   = voucher?.pin || '——————';

  const participantsLabel =
    `${adults} adulte${adults > 1 ? 's' : ''}` +
    (children > 0 ? ` + ${children} enfant${children > 1 ? 's' : ''}` : '');

  const downloadIcs = () => {
    if (!slotDate || !slotStart || !slotEnd) return;
    const ics = buildIcsFile({
      title:       activity?.title || 'Réservation activité CARDND',
      description: `Réservation ${bookingId}`,
      location:    meetingAddress || city,
      startDate: slotDate, startTime: slotStart, endTime: slotEnd,
    });
    const blob = new Blob([ics], { type: 'text/calendar' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `cardnd-${refId}.ics`; a.click();
    URL.revokeObjectURL(url);
  };

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const downloadVoucherPdf = async () => {
    if (!id || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const resp = await axiosAuth.get(`/api/client/activity-reservations/${id}/voucher.pdf`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = `cardnd-voucher-${bookingId}.pdf`; a.click();
      URL.revokeObjectURL(url);
    } catch { /* voucher not available yet — the e-mail copy remains */ }
    setDownloadingPdf(false);
  };

  const shareVoucher = async () => {
    const text = `Réservation CARDND — ${activity?.title || 'Activité'}\n`
      + `${fmtDateLong(slotDate)}${slotStart ? ` à ${slotStart}` : ''}\n`
      + `Booking ID : ${bookingId}${voucher ? `\nPIN : ${pinCode}` : ''}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Mon voucher CARDND', text, url: window.location.href });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${window.location.href}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch { /* user dismissed the share sheet — nothing to do */ }
  };

  return (
    <div className="act-succ">
      <ActivityPrivatePageSEO title={awaitingConfirmation ? "Demande d'activité envoyée | Cardnd" : "Réservation d'activité confirmée | Cardnd"} />

      {/* ── 1. Confirmation band ────────────────────────────────────────── */}
      <header className="act-succ__hero">
        <div className="act-succ__hero-inner">
          <div className="act-succ__hero-main">
            <div className="act-succ__check-circle">
              <i className={awaitingConfirmation ? 'far fa-clock' : 'fas fa-check'} />
            </div>
            <div className="act-succ__hero-text">
              <h1 className="act-succ__headline">
                {awaitingConfirmation ? 'Demande envoyée' : 'Réservation confirmée'}
              </h1>
              <p className="act-succ__subline">
                Merci{reservation.firstName ? ` ${reservation.firstName}` : ''}&nbsp;!
                {awaitingConfirmation ? (
                  <>
                    {' '}Votre demande est en attente de confirmation par l&apos;organisateur.
                    {' '}<strong>Aucun montant n&apos;a été prélevé</strong> : il est seulement
                    {' '}bloqué sur votre carte et ne sera débité qu&apos;à la confirmation.
                    {reservation.email && (
                      <> Récapitulatif envoyé à <strong>{reservation.email}</strong>.</>
                    )}
                  </>
                ) : (
                  reservation.email && (
                    <> Confirmation envoyée à <strong>{reservation.email}</strong>.</>
                  )
                )}
              </p>
            </div>
          </div>
          <Link to={all_routes.userreservations} className="act-succ__hero-link">
            Voir mes réservations <i className="fas fa-arrow-right" />
          </Link>
        </div>
      </header>

      <div className="act-succ__body">

        {/* ── 2. Details + cross-sell (left) · voucher ticket + aide (right) ── */}
        <div className="act-succ__grid">

          <section className="act-succ__card act-succ__details">
            <div className="act-succ__banner">
              {heroImg?.url
                ? <img src={resolveActivityImg(heroImg.url)} alt={activityImageAlt(activity, heroImg)} className="act-succ__banner-img" />
                : <div className="act-succ__banner-img act-succ__banner-img--placeholder" />}
            </div>

            <div className="act-succ__details-body">
              <p className="act-succ__card-label">DÉTAILS DE L&apos;EXPÉRIENCE</p>
              <h2 className="act-succ__exp-title">{activity?.title || 'Votre expérience'}</h2>
              {city && (
                <p className="act-succ__exp-city">
                  <i className="fas fa-location-dot" /> {city}
                </p>
              )}

              <div className="act-succ__meta">
                <div className="act-succ__meta-item">
                  <span className="act-succ__meta-key"><i className="far fa-calendar" /> Date</span>
                  <span className="act-succ__meta-val">{fmtDateLong(slotDate)}</span>
                </div>
                <div className="act-succ__meta-item">
                  <span className="act-succ__meta-key"><i className="far fa-clock" /> Heure</span>
                  <span className="act-succ__meta-val">
                    {slotStart || '—'}{slotEnd ? ` – ${slotEnd}` : ''}
                  </span>
                </div>
                <div className="act-succ__meta-item">
                  <span className="act-succ__meta-key"><i className="fas fa-users" /> Participants</span>
                  <span className="act-succ__meta-val">{participantsLabel}</span>
                </div>
                <div className="act-succ__meta-item">
                  <span className="act-succ__meta-key"><i className="far fa-credit-card" /> Total</span>
                  <span className="act-succ__meta-val">
                    {paidLabel(reservation, fmtPrice)}
                    <span className="act-succ__meta-note">
                      {reservation.paymentMethod === 'online_payment'
                        ? (awaitingConfirmation ? ' · bloqué, non débité' : ' · payé en ligne')
                        : ' · à l’arrivée'}
                    </span>
                  </span>
                </div>
                <div className="act-succ__meta-item act-succ__meta-item--wide">
                  <span className="act-succ__meta-key"><i className="fas fa-map-pin" /> Point de RDV</span>
                  <span className="act-succ__meta-val">{meetingAddress || city || '—'}</span>
                </div>
              </div>
            </div>
          </section>

          {/* ── 3. Voucher ticket + help (right column) ───────────────────── */}
          <aside className="act-succ__aside">
          <div className="act-succ__card act-succ__ticket">
            <p className="act-succ__card-label act-succ__card-label--voucher">VOTRE VOUCHER</p>

            <ProviderTicketsPanel reservation={reservation} />
            <PostBookingContacts reservation={reservation} />
            <div className="act-succ__ticket-qr">
              {voucher ? (
                <div className="act-succ__qr-box">
                  <QRCodeSVG
                    value={voucher.qrToken}
                    className="act-succ__qr-svg"
                    size={168}
                    level="M"
                    aria-label="QR code de la réservation"
                  />
                </div>
              ) : (
                <div className="act-succ__qr-box act-succ__qr-box--pending">
                  <i className="fas fa-envelope-open-text" aria-hidden="true" />
                </div>
              )}
            </div>

            <div className="act-succ__ticket-ids">
              <div className="act-succ__id-block">
                <span className="act-succ__id-key">Booking ID</span>
                <span className="act-succ__id-val">{bookingId}</span>
              </div>
              <div className="act-succ__id-block">
                <span className="act-succ__id-key">PIN code</span>
                <span className="act-succ__id-val">{pinCode}</span>
              </div>
            </div>

            <p className="act-succ__ticket-note">
              {voucher ? (
                <>
                  <i className="fas fa-qrcode" />
                  <span>Présentez ce QR code (ou le PIN) au fournisseur le jour de l&apos;expérience.</span>
                </>
              ) : (
                awaitingConfirmation ? (
                <>
                  <i className="far fa-clock" />
                  <span>Votre voucher (QR code + PIN) vous sera envoyé par e-mail dès que l&apos;organisateur aura confirmé votre demande.</span>
                </>
                ) : (
                <>
                  <i className="far fa-envelope" />
                  <span>Votre voucher (QR code + PIN) vous a été envoyé par e-mail. Retrouvez-le aussi dans votre historique de réservations.</span>
                </>
                )
              )}
            </p>

            <div className="act-succ__ticket-actions">
              {voucher ? (
                <>
                  <button
                    type="button"
                    className="act-succ__btn act-succ__btn--primary"
                    onClick={downloadVoucherPdf}
                    disabled={downloadingPdf}
                  >
                    <i className="fas fa-file-arrow-down" /> {downloadingPdf ? 'Téléchargement…' : 'Télécharger le voucher (PDF)'}
                  </button>
                  <div className="act-succ__actions-row">
                    <button type="button" className="act-succ__btn act-succ__btn--ghost" onClick={downloadIcs}>
                      <i className="far fa-calendar-plus" /> Calendrier
                    </button>
                    <button type="button" className="act-succ__btn act-succ__btn--ghost" onClick={shareVoucher}>
                      <i className="fas fa-share-nodes" /> {copied ? 'Copié !' : 'Partager'}
                    </button>
                  </div>
                </>
              ) : (
                <Link to={all_routes.userreservations} className="act-succ__btn act-succ__btn--primary">
                  Voir mes réservations
                </Link>
              )}
            </div>
          </div>

          {/* Help — compact card under the ticket */}
          <div className="act-succ__card act-succ__help">
            <p className="act-succ__help-title">
              <i className="fas fa-headset" /> Besoin d&apos;aide&nbsp;?
            </p>
            <div className="act-succ__help-links">
              <a href="tel:+212000000000" className="act-succ__help-link">
                <i className="fas fa-phone" /> Appeler
              </a>
              <a href="mailto:contact@cardnd.com" className="act-succ__help-link">
                <i className="far fa-envelope" /> Email
              </a>
              <Link to={all_routes.contactUs} className="act-succ__help-link">
                <i className="fas fa-circle-question" /> Centre d&apos;aide
              </Link>
            </div>
            <p className="act-succ__help-note">
              <i className="fas fa-shield-halved" />
              Annulation gratuite jusqu&apos;à 24h avant l&apos;expérience.
            </p>
          </div>
          </aside>

          {/* ── 4. Cross-sell (left column, under the details) ────────────── */}
          <div className="act-succ__cross">
            <section className="act-succ__card act-succ__section">
              <div className="act-succ__section-head">
                <div className="act-succ__section-titles">
                  <span className="act-succ__section-icon"><i className="fas fa-car-side" /></span>
                  <div>
                    <p className="act-succ__section-label">
                      EXPLOREZ {(city || 'LE MAROC').toUpperCase()} À VOTRE RYTHME
                    </p>
                    <p className="act-succ__section-sub">
                      Louez une voiture et découvrez la région librement.
                    </p>
                  </div>
                </div>
                <Link
                  to={`/listings/listing-grid${city ? `?city=${encodeURIComponent(city)}` : ''}`}
                  className="act-succ__section-more"
                >
                  Voir toutes les voitures →
                </Link>
              </div>
              <VehicleCrossSellRow city={city || undefined} />
            </section>

            {city && (
              <section className="act-succ__card act-succ__section">
                <div className="act-succ__section-head">
                  <div className="act-succ__section-titles">
                    <span className="act-succ__section-icon"><i className="fas fa-compass" /></span>
                    <div>
                      <p className="act-succ__section-label">AUTRES EXPÉRIENCES POPULAIRES</p>
                      <p className="act-succ__section-sub">
                        Complétez votre séjour avec d&apos;autres aventures.
                      </p>
                    </div>
                  </div>
                  <Link
                    to={`${all_routes.activities}?city=${encodeURIComponent(city)}`}
                    className="act-succ__section-more"
                  >
                    Voir toutes →
                  </Link>
                </div>
                <ActivityCrossSell city={city} limit={8} />
              </section>
            )}
          </div>

        </div>

      </div>

      {/* ── Back navigation guard modal ─────────────────────────────────── */}
      {showBackModal && (
        <div className="act-succ__back-overlay" onClick={() => {
          window.history.pushState(null, '', window.location.href);
          setShowBackModal(false);
        }}>
          <div className="act-succ__back-modal" onClick={e => e.stopPropagation()}>
            <div className="act-succ__back-modal-icon">
              <i className="fas fa-house" />
            </div>
            <h3 className="act-succ__back-modal-title">Quitter cette page&nbsp;?</h3>
            <p className="act-succ__back-modal-body">
              {awaitingConfirmation
                ? 'Votre demande est bien enregistrée. Si vous revenez en arrière, vous pourriez accidentellement en créer une nouvelle.'
                : 'Votre réservation est bien confirmée. Si vous revenez en arrière, vous pourriez accidentellement en créer une nouvelle.'}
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
