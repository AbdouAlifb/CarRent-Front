import React, { useEffect, useState, useMemo } from "react";
import axios from "axios";
import { useNavigate, Link } from "react-router-dom";
import BASE_URL from "../../config";
import CarCards from "../home/home-one/CarCards";
import axiosInstance from "../../core/services/axiosInstance";
import { useAuth } from "../../core/context/AuthContext";
import { useLanguage } from "../../core/context/LanguageContext";

type Car = any;

type Props = {
  open: boolean;
  onClose: () => void;
  city: string;
  startDate: string;   // YYYY-MM-DD
  returnDate: string;  // YYYY-MM-DD
  pickupTime: string;  // HH:mm
  returnTime: string;  // HH:mm
};

export default function AvailableCarsModal({
  open,
  onClose,
  city,
  startDate,
  returnDate,
  pickupTime,
  returnTime,
}: Props) {
  const { translations } = useLanguage();
  const t = translations?.listingDetails?.alternativesModal || {};
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [cars, setCars] = useState<Car[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [wishlist, setWishlist] = useState<string[]>([]);

  const params = useMemo(
    () => ({ city, startDate, returnDate, pickupTime, returnTime }),
    [city, startDate, returnDate, pickupTime, returnTime]
  );
  const qs = "?" + new URLSearchParams(params).toString();

  useEffect(() => {
    if (!open) return;
    (async () => {
      try {
        setLoading(true);
        setErr(null);
        const { data } = await axios.get(`${BASE_URL}/api/client/available-cars`, { params });
        setCars(Array.isArray(data?.cars) ? data.cars : data);
      } catch (e: any) {
        setErr(t.loadError || "Unable to load alternative cars.");
      } finally {
        setLoading(false);
      }
    })();
  }, [open, params]); // eslint-disable-line

  const handleWishlistClick = async (carId: string) => {
    if (!isAuthenticated) {
      navigate("/authentication/register");
      return;
    }
    try {
      if (wishlist.includes(carId)) {
        await axiosInstance.delete(`/api/wishlist/${carId}`);
        setWishlist((prev) => prev.filter((id) => id !== carId));
      } else {
        await axiosInstance.post(`/api/wishlist/${carId}`);
        setWishlist((prev) => [...prev, carId]);
      }
    } catch (error) {
      console.error("Error updating wishlist:", error);
    }
  };

  const handleCardNavigate = (car: Car) => {
    onClose();
    navigate(`/listings/listing-details/${car._id}${qs}`);
  };

  const subText =
    (t.subtitle || "in {city} from {start} to {end}")
      .replace("{city}", city)
      .replace("{start}", `${startDate} ${pickupTime}`)
      .replace("{end}", `${returnDate} ${returnTime}`);

  return (
    <div className={`avail-modal ${open ? "is-open" : ""}`} aria-hidden={!open}>
      <div className="am-backdrop" onClick={onClose} />

      <div className="am-dialog" role="dialog" aria-modal="true">
        {/* Close */}
        <button className="am-close" onClick={onClose} aria-label={t.close || "Close"}>×</button>

        {/* Header */}
        <div className="am-head">
          <div className="am-head-row">
            <div className="am-title-wrap">
              <h3 className="am-title-mixed">
                <span className="blk">{t.titleBlack || "This car isn’t available"}</span>{" "}
                <span className="grn">{t.titleGreen || "for the selected dates"}</span>
              </h3>
            </div>

            {/* View all link */}
            <Link
              to={`/listings/listing-grid${qs}`}
              className="am-viewall"
              onClick={onClose}
            >
              {t.viewAll || "See all results"}
            </Link>
          </div>

          <p className="am-sub">{subText}</p>
          <div className="am-divider" />
          <div className="am-kicker">
            <span className="k1">{t.kickerLeft || "Below"}</span>
            <span className="k2">{t.kickerRight || "find cars available for the same dates"}</span>
          </div>
        </div>

        {/* Body */}
        <div className="am-body">
          {loading && <div className="am-loading">{t.loading || "Loading available cars…"}</div>}
          {err && <div className="am-error">{err}</div>}

          {!loading && !err && cars.length > 0 && (
            <div className="am-cars">
              <CarCards
                cars={cars}
                wishlist={wishlist}
                onWishlistClick={handleWishlistClick}
                onCardNavigate={handleCardNavigate}
                hrefQuery={qs}
              />
            </div>
          )}

          {!loading && !err && cars.length === 0 && (
            <div className="am-empty">{t.empty || "No cars found for these dates."}</div>
          )}
        </div>
      </div>

      {/* Scoped styles – fixes overlap & header clash */}
      <style>{`
        .avail-modal{position:fixed; inset:0; display:none; z-index:9999;}
        .avail-modal.is-open{display:block;}
        .am-backdrop{position:absolute; inset:0; background:rgba(0,0,0,.46);}

        .am-dialog{
          position:absolute; inset:auto auto 0 50%; transform:translateX(-50%);
          width:min(1020px, 94vw); max-height:88vh; overflow:hidden;
          margin:4vh 0; background:#fff; border-radius:20px;
          box-shadow:0 24px 80px rgba(0,0,0,.22); display:flex; flex-direction:column;
        }

        .am-close{
          position:absolute; top:12px; right:12px; width:36px; height:36px; border-radius:12px;
          border:1px solid #e5e7eb; background:#fff; cursor:pointer; font-size:20px; line-height:1;
          z-index:3; /* ensure it's above header row but not overlapping content */
        }

        .am-head{
          padding:18px 18px 12px;
          padding-right:64px; /* reserve space so the × never sits on the link */
        }
        .am-head-row{display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;}
        .am-title-wrap{display:flex; align-items:center; gap:10px;}
        .am-icon{font-size:28px;}

        .am-title-mixed{margin:0; font-size:18px; font-weight:800; line-height:1.2;}
        .am-title-mixed .blk{color:#0f172a;}
        .am-title-mixed .grn{color:#065A2B;}

        .am-sub{margin:6px 2px 10px; color:#475569; font-size:13px;}
        .am-divider{height:1px; background:#e5e7eb; border:0; margin:6px 0 8px;}

        .am-kicker{display:flex; align-items:center; gap:6px; margin:0 2px 4px;}
        .am-kicker .k1{color:#111827; font-weight:700; font-size:13px;}
        .am-kicker .k2{
          color:#065A2B; font-weight:700; font-size:13px;
          background:#eaf7f0; border:1px solid #dff3e7; border-radius:999px; padding:2px 8px;
        }

        .am-viewall{
          border:1px solid #111; border-radius:12px; padding:8px 12px; font-weight:700; font-size:12px;
          color:#111; text-decoration:none; transition:all .15s ease;
        }
        .am-viewall:hover{background:#111; color:#fff;}

        .am-body{padding:8px 6px 14px; display:flex; flex-direction:column; gap:8px;}
        .am-loading, .am-error, .am-empty{padding:24px; text-align:center; color:#6b7280;}

        /* --- FIX: Horizontal rail without overlap on mobile --- */
        .avail-modal .car-cards-section .container{padding:0 12px;}
        .avail-modal .car-cards-grid{
          display:flex !important;            /* override any global grid */
          overflow-x:auto; gap:12px; padding:4px 4px 10px;
          scroll-snap-type:x mandatory;
        }
        .avail-modal .car-cards-grid .card{
          flex:0 0 260px;                      /* fixed width column */
          width:260px;                         /* lock width so cards never overlay */
          scroll-snap-align:start;
        }
        .avail-modal .card__pricing-v2{margin:6px 2px 2px;}

        @media (max-width:560px){
          .am-dialog{width:96vw; border-radius:16px;}
          .am-head-row{flex-direction:column; align-items:flex-start;}
          .am-viewall{margin-top:8px;}        /* moves below the title on small screens */
          .avail-modal .car-cards-grid .card{flex:0 0 230px; width:230px;}
        }
      `}</style>
    </div>
  );
}
