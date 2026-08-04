import React, { useContext, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import BASE_URL from "../../config";
import { ReservationContext } from "./ReservationContext";
import { all_routes } from "../router/all_routes";
import { useLanguage } from "../../core/context/LanguageContext";
import { useCurrency } from "../../core/context/CurrencyContext";
import { computeRentalDays } from "../../core/utils/rentalDays";
import "./booking-success.css";

/**
 * Post-checkout page. Reached ONLY after the card was accepted by Stripe.
 *
 * What is true at this moment — and what the page must therefore not overclaim:
 * vehicle intents use MANUAL capture, so the client's card is *pre-authorised*
 * (`requires_capture`) and the reservation has just entered diffusion. No agency
 * has accepted yet, no money has moved, and the voucher — booking code, PIN and
 * QR — does not exist: `reservationVoucherService` mints it only when an agency
 * ACCEPTS, and it reaches the client in the confirmation e-mail (e-mail #2).
 * So this page deliberately shows a *pending* voucher panel that says the code
 * is coming, instead of a QR the backend cannot have issued.
 *
 * Data sources, in order of preference:
 *   1. `location.state.reservation` — the reservation the API returned at
 *      creation (real _id, totalPrice, payment.chargedPortionMad).
 *   2. `ReservationContext` — the checkout form data, which survives a reload.
 * Everything read from (1) is fixed at creation time; the reservation's *status*
 * is deliberately NOT read from it, because that snapshot is already stale.
 */

/** Support line — the number the footer, contact page and profile all use. */
const SUPPORT_TEL = "+212708282195";
const SUPPORT_TEL_DISPLAY = "+212 708 282 195";
const SUPPORT_WA = "212708282195";

/** RFC 5545 text escaping — a car name with a comma would break the file. */
export const icsEscape = (value: string) =>
  String(value)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

const icsStamp = (d: Date) =>
  `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(
    d.getUTCDate()
  ).padStart(2, "0")}T${String(d.getUTCHours()).padStart(2, "0")}${String(
    d.getUTCMinutes()
  ).padStart(2, "0")}${String(d.getUTCSeconds()).padStart(2, "0")}Z`;

/**
 * A multi-day rental as a calendar event. Times are written as FLOATING local
 * times (no Z, no TZID): the pickup reads as "26 October at 03:00" wherever the
 * client opens it, which is exactly what they were shown at checkout. Attaching
 * a TZID without a full VTIMEZONE block is worse — several clients drop the
 * event entirely.
 */
export function buildRentalIcs(opts: {
  uid: string;
  title: string;
  description?: string;
  location?: string;
  start: Date;
  startTime?: string;
  end: Date;
  endTime?: string;
}) {
  const dayPart = (d: Date) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(
      d.getDate()
    ).padStart(2, "0")}`;
  const timePart = (t?: string) => `${String(t || "12:00").replace(":", "")}00`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CARDND//Vehicle booking//FR",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${icsEscape(opts.uid)}@cardnd.com`,
    `DTSTAMP:${icsStamp(new Date())}`,
    `DTSTART:${dayPart(opts.start)}T${timePart(opts.startTime)}`,
    `DTEND:${dayPart(opts.end)}T${timePart(opts.endTime)}`,
    `SUMMARY:${icsEscape(opts.title)}`,
    opts.description ? `DESCRIPTION:${icsEscape(opts.description)}` : "",
    opts.location ? `LOCATION:${icsEscape(opts.location)}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
}

const BookingSuccess = () => {
  const { translations } = useLanguage();
  const { fmtPrice } = useCurrency();
  const { reservationData } = useContext(ReservationContext);
  const navigate = useNavigate();
  const location = useLocation();

  const [showExitModal, setShowExitModal] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const stayHere = () => {
    window.history.pushState(null, "", window.location.href);
    setShowExitModal(false);
  };

  useEffect(() => {
    window.history.pushState(null, "", window.location.href);
    const onPopState = () => setShowExitModal(true);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Escape + scroll lock while either overlay is open.
  const anyOverlayOpen = showDetails || showExitModal;
  useEffect(() => {
    if (!anyOverlayOpen) return;
    const onKey = (e: KeyboardEvent) => {
      // The exit guard is a deliberate speed bump, so only the details sheet
      // closes on Escape.
      if (e.key === "Escape") setShowDetails(false);
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [anyOverlayOpen]);

  const copy = translations.bookingSuccess;

  if (!reservationData.car) {
    return <div>Loading...</div>;
  }

  // The reservation as the API returned it at creation, when available.
  const created = (location.state as any)?.reservation || null;

  const startDate = new Date(reservationData.startDate as any);
  const returnDate = new Date(reservationData.returnDate as any);
  const pickupTime = reservationData.pickupTime || "";
  const returnTime = reservationData.returnTime || "";

  // Billable days — the same helper the checkout and the backend price on, so
  // "4 jours" here can never contradict what was charged.
  const numberOfDays = computeRentalDays(
    startDate,
    returnDate,
    pickupTime,
    returnTime
  );

  // Support reference. NOT the voucher code: the definitive booking code
  // (CRD-CA-/CRD-BK-) is minted only when an agency accepts. This mirrors the
  // CD- reference the backend prints on the e-mail.
  const reservationId = created?._id || (reservationData as any)?._id || "";
  const reference = reservationId
    ? `CD-${String(reservationId).slice(-6).toUpperCase()}`
    : null;

  const carTitle =
    [
      typeof reservationData.car?.brand === "object"
        ? reservationData.car.brand?.name
        : reservationData.car?.brand,
      typeof reservationData.car?.subBrand === "object"
        ? reservationData.car.subBrand?.name
        : reservationData.car?.subBrand,
      reservationData.car?.registrationYear,
    ]
      .filter(Boolean)
      .join(" ") || reservationData.car?.name || "—";

  const carImagePath =
    typeof reservationData.car?.subBrand === "object" &&
    reservationData.car?.subBrand?.images?.length
      ? reservationData.car.subBrand.images[0]
      : reservationData.car?.images?.length
      ? reservationData.car.images[0]
      : null;
  const carImageSrc = carImagePath ? `${BASE_URL}/api${carImagePath}` : null;

  const isDelivery = reservationData.rentalType === "delivery";
  const pickupPlace =
    (isDelivery
      ? reservationData.deliveryLocation
      : reservationData.car?.location) ||
    reservationData.car?.city ||
    "—";
  const returnPlace =
    (reservationData.sameReturnLocation
      ? pickupPlace
      : reservationData.returnLocation) || pickupPlace;

  const driverName =
    [reservationData.firstName, reservationData.lastName]
      .filter(Boolean)
      .join(" ") || "—";

  const fmtLongDate = (d: Date) =>
    Number.isNaN(d.getTime())
      ? "—"
      : d.toLocaleDateString("fr-MA", {
          day: "numeric",
          month: "long",
          year: "numeric",
        });
  const fmtShortDate = (d: Date) =>
    Number.isNaN(d.getTime())
      ? "—"
      : d.toLocaleDateString("fr-MA", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });

  /* ── Money ──────────────────────────────────────────────────────────────
     Read from the created reservation when we have it (these are fixed at
     creation), falling back to the form total. `chargedPortionMad` is the
     MAD-equivalent of what the card was authorised for: under the default
     'full' mode that is the whole total and no balance remains; under
     'commission_only' the difference is cash due at the agency.            */
  const totalPrice =
    Number(created?.totalPrice ?? reservationData.totalPrice) || 0;
  const chargedMadRaw = created?.payment?.chargedPortionMad;
  const chargedMad = chargedMadRaw == null ? null : Number(chargedMadRaw) || 0;
  const balanceOnPickup =
    chargedMad == null ? 0 : Math.max(0, Math.round(totalPrice - chargedMad));
  const depositAmount = Number(reservationData.car?.deposit) || 0;

  const downloadIcs = () => {
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(returnDate.getTime()))
      return;
    const ics = buildRentalIcs({
      uid: reservationId || `${Date.now()}`,
      title: copy.calendar.eventTitle.replace("{car}", carTitle),
      description: copy.calendar.eventDescription
        .replace("{reference}", reference || "—")
        .replace("{support}", SUPPORT_TEL_DISPLAY),
      location: pickupPlace,
      start: startDate,
      startTime: pickupTime,
      end: returnDate,
      endTime: returnTime,
    });
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cardnd-${reference || "reservation"}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const facts = [
    {
      icon: "bx bx-calendar-alt",
      label: copy.facts.pickupDate,
      value: fmtLongDate(startDate),
    },
    {
      icon: "bx bx-calendar-check",
      label: copy.facts.returnDate,
      value: fmtLongDate(returnDate),
    },
    {
      icon: "bx bx-time-five",
      label: copy.facts.duration,
      value: copy.facts.days.replace("{count}", String(numberOfDays)),
    },
    {
      icon: "bx bx-map-pin",
      label: isDelivery ? copy.facts.deliveryPoint : copy.facts.pickupPoint,
      value: pickupPlace,
    },
    {
      icon: "bx bx-time",
      label: copy.facts.pickupTime,
      value: pickupTime || copy.facts.timeNotSet,
    },
    {
      icon: "bx bx-time",
      label: copy.facts.returnTime,
      value: returnTime || copy.facts.timeNotSet,
    },
    {
      icon: "bx bx-user",
      label: copy.facts.mainDriver,
      value: driverName,
    },
  ];

  return (
    <div className="bks-page">
      <ToastContainer />

      <div className="container">
        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <div className="bks-card bks-hero__card">
          <div className="bks-hero">
            <span className="bks-hero__check">
              <i className="bx bx-check" />
            </span>
            <div>
              <h1 className="bks-hero__title">{copy.confirmation}</h1>
              <p className="bks-hero__lead">
                {copy.Emailed} <strong>{reservationData.email}</strong>.
              </p>
              <p className="bks-hero__lead">{copy.PendingNote}</p>
            </div>
          </div>
        </div>

        <div className="bks-grid">
          {/* ── Main column ────────────────────────────────────────────── */}
          <div className="bks-main">
            {/* Vehicle */}
            <section className="bks-card">
              <h2 className="bks-label">{copy.sections.rental}</h2>
              <div className="bks-veh">
                {carImageSrc ? (
                  <span className="bks-veh__media">
                    <img src={carImageSrc} alt={carTitle} />
                  </span>
                ) : (
                  <span className="bks-veh__media bks-veh__media--empty">
                    {copy.noImage}
                  </span>
                )}

                <div className="bks-veh__body">
                  <h3 className="bks-veh__name">{carTitle}</h3>
                  {reservationData.car?.city && (
                    <p className="bks-veh__city">
                      <i className="bx bx-map" />
                      {reservationData.car.city}
                    </p>
                  )}

                  <div className="bks-facts">
                    {facts.map((f) => (
                      <div className="bks-fact" key={f.label}>
                        <span className="bks-fact__k">
                          <i className={f.icon} />
                          {f.label}
                        </span>
                        <p className="bks-fact__v">{f.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bks-actions">
                <button
                  type="button"
                  className="bks-btn bks-btn--primary"
                  onClick={() => setShowDetails(true)}
                >
                  {copy.actions.viewBooking}
                </button>
                <button
                  type="button"
                  className="bks-btn bks-btn--ghost"
                  onClick={downloadIcs}
                >
                  <i className="bx bx-calendar-plus" />
                  {copy.actions.addToCalendar}
                </button>
              </div>
            </section>

            {/* Payment recap */}
            <section className="bks-card">
              <h2 className="bks-label">{copy.sections.payment}</h2>
              <div className="bks-pay">
                <div className="bks-rows">
                  <div className="bks-row">
                    <span className="bks-row__k">{copy.pay.rentalTotal}</span>
                    <span className="bks-row__v">{fmtPrice(totalPrice)}</span>
                  </div>

                  {chargedMad != null && chargedMad > 0 && (
                    <div className="bks-row bks-row--muted">
                      <span className="bks-row__k">{copy.pay.authorised}</span>
                      <span className="bks-row__v">{fmtPrice(chargedMad)}</span>
                    </div>
                  )}

                  {balanceOnPickup > 0 && (
                    <div className="bks-row bks-row--strong">
                      <span className="bks-row__k">
                        {copy.pay.balanceOnPickup}
                      </span>
                      <span className="bks-row__v">
                        {fmtPrice(balanceOnPickup)}
                      </span>
                    </div>
                  )}

                  {depositAmount > 0 && (
                    <div className="bks-row">
                      <span className="bks-row__k">{copy.pay.deposit}</span>
                      <span className="bks-row__v">{fmtPrice(depositAmount)}</span>
                    </div>
                  )}
                </div>

                <div className="bks-notice">
                  <i className="bx bx-info-circle" />
                  <div>
                    <p>{copy.pay.documentsNote}</p>
                    {depositAmount > 0 && <p>{copy.pay.depositNote}</p>}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* ── Right rail ─────────────────────────────────────────────── */}
          <aside className="bks-rail">
            {/* Voucher — pending, on purpose. The code/PIN/QR do not exist
                until an agency accepts (reservationVoucherService). */}
            <div className="bks-ticket">
              <div className="bks-ticket__head">
                <h2 className="bks-ticket__title">{copy.voucherPending.title}</h2>
                <p className="bks-ticket__sub">{copy.voucherPending.subtitle}</p>
              </div>

              <div className="bks-pending">
                <span className="bks-pending__icon">
                  <i className="bx bx-time-five" />
                </span>
                <p className="bks-pending__t">{copy.voucherPending.badge}</p>
                <p className="bks-pending__d">{copy.voucherPending.explain}</p>
              </div>

              {reference && (
                <>
                  <div className="bks-ticket__sep" />
                  <span className="bks-ticket__k">{copy.ReservationNumber}</span>
                  <p className="bks-ticket__v">{reference}</p>
                </>
              )}

              {!Number.isNaN(startDate.getTime()) && (
                <div className="bks-ticket__badge">
                  <i className="bx bx-calendar-check" />
                  <span>
                    {copy.voucherPending.validFor
                      .replace("{date}", fmtShortDate(startDate))
                      .replace("{time}", pickupTime || "—")}
                  </span>
                </div>
              )}

              <ol className="bks-steps">
                {[
                  copy.voucherPending.step1,
                  copy.voucherPending.step2,
                  copy.voucherPending.step3,
                ].map((step, i) => (
                  <li key={step}>
                    <span className="bks-steps__n">{i + 1}</span>
                    <p>{step}</p>
                  </li>
                ))}
              </ol>

              <div className="bks-ticket__foot">
                <i className="bx bx-shield" />
                <span>{copy.voucherPending.cancellation}</span>
              </div>
            </div>

            {/* Support */}
            <section className="bks-card">
              <div className="bks-help__head">
                <span className="bks-help__icon">
                  <i className="bx bx-support" />
                </span>
                <h2 className="bks-help__t">{copy.help.title}</h2>
              </div>
              <p className="bks-help__d">{copy.help.body}</p>
              <div className="bks-help__links">
                <a className="bks-btn bks-btn--soft" href={`tel:${SUPPORT_TEL}`}>
                  <i className="bx bx-phone" />
                  <span className="bks-help__num">{SUPPORT_TEL_DISPLAY}</span>
                </a>
                <a
                  className="bks-btn bks-btn--soft bks-help__wa"
                  href={`https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(
                    copy.help.whatsappMessage.replace(
                      "{reference}",
                      reference || "—"
                    )
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <i className="bx bxl-whatsapp" />
                  {copy.help.whatsapp}
                </a>
              </div>
            </section>
          </aside>
        </div>
      </div>

      {/* ── Reservation details sheet ──────────────────────────────────── */}
      {showDetails && (
        <div
          className="bks-sheet__backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={copy.sheet.title}
          onClick={() => setShowDetails(false)}
        >
          <div className="bks-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="bks-sheet__grip" />
            <div className="bks-sheet__head">
              <h3 className="bks-sheet__title">{copy.sheet.title}</h3>
              <button
                type="button"
                className="bks-sheet__close"
                onClick={() => setShowDetails(false)}
                aria-label={copy.sheet.close}
              >
                <i className="bx bx-x" />
              </button>
            </div>

            <div className="bks-sheet__body">
              <div className="bks-sheet__group">
                <h4 className="bks-sheet__gt">{copy.sheet.vehicle}</h4>
                <div className="bks-sheet__row">
                  <span className="bks-sheet__k">{copy.sheet.model}</span>
                  <span className="bks-sheet__v">{carTitle}</span>
                </div>
                {reservationData.car?.city && (
                  <div className="bks-sheet__row">
                    <span className="bks-sheet__k">{copy.sheet.city}</span>
                    <span className="bks-sheet__v">
                      {reservationData.car.city}
                    </span>
                  </div>
                )}
                <div className="bks-sheet__row">
                  <span className="bks-sheet__k">{copy.sheet.rentalType}</span>
                  <span className="bks-sheet__v">
                    {isDelivery ? copy.sheet.delivery : copy.sheet.selfPickup}
                  </span>
                </div>
              </div>

              <div className="bks-sheet__group">
                <h4 className="bks-sheet__gt">{copy.sheet.when}</h4>
                <div className="bks-sheet__row">
                  <span className="bks-sheet__k">{copy.facts.pickupDate}</span>
                  <span className="bks-sheet__v">
                    {fmtLongDate(startDate)} ·{" "}
                    {pickupTime || copy.facts.timeNotSet}
                  </span>
                </div>
                <div className="bks-sheet__row">
                  <span className="bks-sheet__k">{copy.facts.returnDate}</span>
                  <span className="bks-sheet__v">
                    {fmtLongDate(returnDate)} ·{" "}
                    {returnTime || copy.facts.timeNotSet}
                  </span>
                </div>
                <div className="bks-sheet__row">
                  <span className="bks-sheet__k">{copy.facts.duration}</span>
                  <span className="bks-sheet__v">
                    {copy.facts.days.replace("{count}", String(numberOfDays))}
                  </span>
                </div>
                <div className="bks-sheet__row">
                  <span className="bks-sheet__k">
                    {isDelivery ? copy.facts.deliveryPoint : copy.facts.pickupPoint}
                  </span>
                  <span className="bks-sheet__v">{pickupPlace}</span>
                </div>
                <div className="bks-sheet__row">
                  <span className="bks-sheet__k">{copy.sheet.returnPlace}</span>
                  <span className="bks-sheet__v">{returnPlace}</span>
                </div>
              </div>

              <div className="bks-sheet__group">
                <h4 className="bks-sheet__gt">{copy.sheet.driver}</h4>
                <div className="bks-sheet__row">
                  <span className="bks-sheet__k">{copy.facts.mainDriver}</span>
                  <span className="bks-sheet__v">{driverName}</span>
                </div>
                <div className="bks-sheet__row">
                  <span className="bks-sheet__k">{copy.sheet.email}</span>
                  <span className="bks-sheet__v">{reservationData.email}</span>
                </div>
                {reservationData.phoneNumber && (
                  <div className="bks-sheet__row">
                    <span className="bks-sheet__k">{copy.sheet.phone}</span>
                    <span className="bks-sheet__v">
                      +{reservationData.phoneNumber}
                    </span>
                  </div>
                )}
              </div>

              <div className="bks-sheet__group">
                <h4 className="bks-sheet__gt">{copy.sections.payment}</h4>
                <div className="bks-sheet__row">
                  <span className="bks-sheet__k">{copy.pay.rentalTotal}</span>
                  <span className="bks-sheet__v">{fmtPrice(totalPrice)}</span>
                </div>
                {chargedMad != null && chargedMad > 0 && (
                  <div className="bks-sheet__row">
                    <span className="bks-sheet__k">{copy.pay.authorised}</span>
                    <span className="bks-sheet__v">{fmtPrice(chargedMad)}</span>
                  </div>
                )}
                {balanceOnPickup > 0 && (
                  <div className="bks-sheet__row">
                    <span className="bks-sheet__k">
                      {copy.pay.balanceOnPickup}
                    </span>
                    <span className="bks-sheet__v">
                      {fmtPrice(balanceOnPickup)}
                    </span>
                  </div>
                )}
                {depositAmount > 0 && (
                  <div className="bks-sheet__row">
                    <span className="bks-sheet__k">{copy.pay.deposit}</span>
                    <span className="bks-sheet__v">{fmtPrice(depositAmount)}</span>
                  </div>
                )}
                {reference && (
                  <div className="bks-sheet__row">
                    <span className="bks-sheet__k">{copy.ReservationNumber}</span>
                    <span className="bks-sheet__v">{reference}</span>
                  </div>
                )}
              </div>

              <div className="bks-actions bks-sheet__actions">
                <Link
                  to={all_routes.userreservations}
                  className="bks-btn bks-btn--soft"
                >
                  {copy.sheet.allBookings}
                </Link>
                <button
                  type="button"
                  className="bks-btn bks-btn--ghost"
                  onClick={downloadIcs}
                >
                  <i className="bx bx-calendar-plus" />
                  {copy.actions.addToCalendar}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Leave-page guard ───────────────────────────────────────────── */}
      {showExitModal && (
        <div className="bks-exit__backdrop" onClick={stayHere}>
          <div className="bks-exit" onClick={(e) => e.stopPropagation()}>
            <span className="bks-exit__icon">
              <i className="bx bx-home-alt" />
            </span>
            <h3 className="bks-exit__t">{copy.exit.title}</h3>
            <p className="bks-exit__d">{copy.exit.body}</p>
            <div className="bks-exit__btns">
              <button
                type="button"
                className="bks-btn bks-btn--primary"
                onClick={() => navigate(all_routes.homeOne)}
              >
                <i className="bx bx-home-alt" />
                {copy.exit.goHome}
              </button>
              <button
                type="button"
                className="bks-btn bks-btn--soft"
                onClick={stayHere}
              >
                {copy.exit.stay}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BookingSuccess;
