import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import axiosInstance from '../../core/services/axiosInstance';
import BASE_URL from '../../config';
import { activityImageAlt, resolveActivityImg } from './activityImgUtils';
import { useAuth } from '../../core/context/AuthContext';
import { useCurrency } from '../../core/context/CurrencyContext';
import { all_routes } from '../router/all_routes';
import { useLanguage } from '../../core/context/LanguageContext';
import { Activity } from './types';
import { optionTimes, activityOptions, defaultOption, discountBadge, hasPacks, isGroupPack, participantBounds, resolveOption, seasonalLabel } from './activityPricing';
import { activityFromPrice, optionPrice } from './activityQuote';
import { useActivityQuote } from './useActivityQuote';
import ActivityAuthModal from './ActivityAuthModal';
import { cancelPolicyFull, cancelPolicyShort } from './activityPolicy';
import {
  ActivityBadges, ActivityBenefits, ActivityHighlights, ActivityVisitedPlaces,
  ActivityOnSiteFees, ActivityRestrictionsBlock, ActivityReviews,
} from './ActivityContentSections';
import ActivityCrossSell from './ActivityCrossSell';
import VehicleCrossSellRow from './VehicleCrossSellRow';
import { ActivityDetailSEO, ActivityPrivatePageSEO } from './ActivitySEO';
import { activityDetailPath } from './activityRouteUtils';
import { ActivitySupplierContent } from './ActivitySupplierContent';
import './activities.css';

type Tab = 'apercu' | 'inclus' | 'conditions';

const DAY_LABELS_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const DAY_LABELS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const fmtDuration = (min: number) => {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
};

const todayISO = () => new Date().toISOString().slice(0, 10);

const ActivityDetails: React.FC = () => {
  const { id, publicId } = useParams<{ id?: string; publicId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { translations, selectedLanguage } = useLanguage();
  const t = translations?.activities || {};
  const isEn = selectedLanguage === 'en';

  const { isAuthenticated } = useAuth();
  const { fmtPrice } = useCurrency();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('apercu');
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [selectedTime, setSelectedTime] = useState('');
  const [participants, setParticipants] = useState(2);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [dateChosen, setDateChosen] = useState(false); // packs revealed once a date is picked
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIdx,  setLightboxIdx]  = useState(0);

  useEffect(() => {
    if (!id && !publicId) return;
    setLoading(true);
    setError(null);
    const endpoint = publicId
      ? `${BASE_URL}/api/client/activities/public/${encodeURIComponent(publicId)}`
      : `${BASE_URL}/api/client/activities/${encodeURIComponent(id as string)}`;
    axios.get(endpoint)
      .then(r => {
        const loadedActivity: Activity = r.data;
        setActivity(loadedActivity);
        setSelectedOptionId(defaultOption(loadedActivity)?._id || null);

        // Legacy or stale descriptive URLs converge on one canonical path.
        // Query parameters are retained, including a user's booking selection.
        const canonicalPath = activityDetailPath(loadedActivity);
        if (loadedActivity.publicId && location.pathname !== canonicalPath) {
          navigate(`${canonicalPath}${location.search}`, { replace: true });
        }
      })
      .catch(e => setError(e.response?.data?.message || 'Activité introuvable'))
      .finally(() => setLoading(false));
  }, [id, publicId, location.pathname, location.search, navigate]);

  useEffect(() => {
    if (!isAuthenticated || !activity?._id) return;
    axiosInstance.get('/api/activity-wishlist')
      .then(r => setIsWishlisted((r.data || []).some((a: any) => a._id === activity._id)))
      .catch(() => { /* ignore — wishlist is non-critical */ });
  }, [isAuthenticated, activity?._id]);

  const doWishlistToggle = async () => {
    if (!activity?._id) return;
    try {
      if (isWishlisted) {
        await axiosInstance.delete(`/api/activity-wishlist/${activity._id}`);
        setIsWishlisted(false);
      } else {
        await axiosInstance.post(`/api/activity-wishlist/${activity._id}`);
        setIsWishlisted(true);
      }
    } catch { /* ignore — optimistic update, UI already reflects intent */ }
  };

  // Gate an action behind an account: open the in-page auth modal (no guest),
  // resume the action once authenticated.
  const requireAuth = (action: () => void) => {
    if (isAuthenticated) { action(); return; }
    pendingActionRef.current = action;
    setAuthOpen(true);
  };

  const onAuthSuccess = () => {
    setAuthOpen(false);
    const fn = pendingActionRef.current;
    pendingActionRef.current = null;
    fn?.();
  };

  const handleWishlistToggle = () => requireAuth(doWishlistToggle);

  const goToCheckout = () => {
    if (!activity) return;
    // Pass the selection via BOTH router state and the URL query, so it
    // survives a reload / direct link / any lost router state on checkout.
    const qs = new URLSearchParams({
      date: selectedDate,
      time: selectedTime,
      pax: String(participants),
      ...(selectedOptionId ? { opt: String(selectedOptionId) } : {}),
    }).toString();
    navigate(`${all_routes.activitiesCheckout}/${activity._id}?${qs}`, {
      state: { selectedDate, selectedTime, participants, selectedOptionId },
    });
  };

  const availableTimes = useMemo(() => optionTimes(activity, selectedOptionId, selectedDate), [activity, selectedOptionId, selectedDate]);

  useEffect(() => {
    if (availableTimes.length > 0 && !availableTimes.includes(selectedTime)) {
      setSelectedTime(availableTimes[0]);
    } else if (availableTimes.length === 0) {
      setSelectedTime('');
    }
  }, [availableTimes]);

  const options = useMemo(() => activityOptions(activity), [activity]);
  const packs = hasPacks(activity);

  // The price shown here is the SERVER's, exactly as the checkout will charge it
  // (B12.4) — the page no longer reimplements the tier and commission rules.
  const { quote, loading: quoteLoading, error: quoteError } = useActivityQuote(
    activity?._id,
    { optionId: selectedOptionId, date: selectedDate, startTime: selectedTime, participants },
    !!activity
  );

  const totalPrice = quote?.total ?? null;
  const compareAt = quote?.compareAt ?? null;
  // The headline "à partir de" figure is the server's per-option from-price.
  // Per-person by construction — `fromPriceMinor` divides a flat group price by the
  // people it covers so the headline stays comparable across options.
  const unitPrice = useMemo(
    () => optionPrice(activity, selectedOptionId).basis === 'per_group'
      ? activityFromPrice(activity)
      : (optionPrice(activity, selectedOptionId).amount ?? activityFromPrice(activity)),
    [activity, selectedOptionId]
  );
  const seasonNote = useMemo(() => seasonalLabel(activity, selectedDate), [activity, selectedDate]);
  const discBadge = useMemo(() => discountBadge(activity), [activity]);
  const currentOption = useMemo(() => resolveOption(activity, selectedOptionId), [activity, selectedOptionId]);
  // Whether the selected pack is flat-priced (privatisation). Structure, not money:
  // the amount comes from the quote like every other price on this page.
  const currentOptionDoc = useMemo(() => resolveOption(activity, selectedOptionId), [activity, selectedOptionId]);
  const isPrivatePack = isGroupPack(currentOptionDoc);
  const privateMax = currentOptionDoc?.maxParticipants ?? null;
  const defaultPackId = useMemo(() => activityOptions(activity).find(o => o.isDefault)?._id, [activity]); // tagged "most popular"

  // Allowed participant range for the selected pack (private/fixed packs lock the counter).
  const bounds = useMemo(() => participantBounds(activity, selectedOptionId), [activity, selectedOptionId]);
  // Keep the headcount inside the selected pack's range so a tier always matches.
  useEffect(() => {
    setParticipants(p => Math.min(bounds.max, Math.max(bounds.min, p)));
  }, [bounds.min, bounds.max]);

  const fixedHint = bounds.fixed
    ? (t.fixedGroupHint || (isEn
        ? 'This option is set for {count} guest(s) — fixed group size.'
        : 'Formule prévue pour {count} personne(s) — nombre fixe.')).replace('{count}', String(bounds.min))
    : '';

  const groupOk = activity
    ? participants >= (activity.groupSizeMin || 1) && participants <= (activity.groupSizeMax || 99)
    : false;

  useEffect(() => {
    if (!lightboxOpen || !activity) return;
    const count = (activity.images || []).length;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape')      setLightboxOpen(false);
      if (e.key === 'ArrowLeft')   setLightboxIdx(i => (i - 1 + count) % count);
      if (e.key === 'ArrowRight')  setLightboxIdx(i => (i + 1) % count);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen, activity]);

  if (loading) return (
    <div className="activity-detail activity-detail--loading">
      <p>{t.loading || 'Chargement...'}</p>
    </div>
  );
  if (error || !activity) return (
    <>
      <ActivityPrivatePageSEO title={isEn ? 'Activity unavailable | Cardnd' : 'Activité indisponible | Cardnd'} />
      <div className="activity-detail activity-detail--loading">
        <p>{error || (t.notFound || 'Activité introuvable')}</p>
      </div>
    </>
  );

  const displayedImages = currentOption?.images?.length ? (activity.images || []).filter(img => currentOption.images?.includes(img.url)) : activity.images || [];
  const displayedIncludes = currentOption?.servicesMode === 'replace' ? currentOption.includes || [] : activity.includes || [];
  const displayedExcludes = currentOption?.servicesMode === 'replace' ? currentOption.excludes || [] : activity.excludes || [];
  const sortedImages = displayedImages.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const sideImages   = sortedImages.slice(1, 5);
  const extraCount   = Math.max(0, sortedImages.length - 5);
  const galleryMod   = sortedImages.length === 0 ? 'single'
    : sortedImages.length === 1 ? 'single'
    : sideImages.length === 1   ? '2'
    : sideImages.length === 2   ? '3'
    : 'many';

  // SEO — rendered at top of the component tree
  const dayLabels = isEn ? DAY_LABELS_EN : DAY_LABELS_FR;
  const meetingInstructions = isEn ? activity.meetingPoint?.instructionsEn : activity.meetingPoint?.instructionsFr;
  const categoryName = typeof activity.categoryId === 'object' && activity.categoryId !== null
    ? (activity.categoryId as { name?: string }).name
    : undefined;

  // The blended figure (real ratings + the editorial seeded ones) is what every other
  // surface shows; the raw `ratingStats` is only the fallback for an older payload.
  const ratingAvg   = activity.displayRating?.avg ?? activity.ratingStats?.avg ?? 0;
  const ratingTotal = activity.displayRating?.total ?? activity.ratingStats?.total ?? 0;

  return (
    <div className="activity-detail">
      <ActivityDetailSEO activity={activity} />

      <div className="activity-detail__back-wrap">
        <Link to={all_routes.activities} className="activity-checkout__back">
          <i className="fas fa-chevron-left" />
          {isEn ? 'Back to Activities' : 'Retour aux activités'}
        </Link>
      </div>

      {/* ── Gallery ───────────────────────────────────────────────────────── */}
      <div className="activity-detail__gallery-wrap">
        <div className={`activity-detail__gallery activity-detail__gallery--${galleryMod}`}>

          {/* Main image */}
          {sortedImages.length === 0 ? (
            <div className="activity-detail__gallery-main activity-detail__gallery-main--empty" />
          ) : (
            <div className="activity-detail__gallery-main"
              onClick={() => { setLightboxIdx(0); setLightboxOpen(true); }}>
              <img src={resolveActivityImg(sortedImages[0].url)} alt={activityImageAlt(activity, sortedImages[0])} />
            </div>
          )}

          {/* Side grid */}
          {sideImages.length > 0 && (
            <div className="activity-detail__gallery-side">
              {sideImages.map((img, i) => (
                <div key={i} className="activity-detail__gallery-cell"
                  onClick={() => { setLightboxIdx(i + 1); setLightboxOpen(true); }}>
                  <img src={resolveActivityImg(img.url)} alt={activityImageAlt(activity, img)} />
                  {i === sideImages.length - 1 && extraCount > 0 && (
                    <div className="activity-detail__gallery-overlay">
                      <span>+{extraCount}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Overlaid controls */}
          {activity.bookingType === 'private' && (
            <span className="activity-detail__hero-badge">Privé</span>
          )}
          <div className="activity-detail__hero-actions">
            <button type="button" className="activity-detail__icon-btn" aria-label="Partager">
              <i className="fas fa-share-alt" />
            </button>
            <button type="button"
              className={`activity-detail__icon-btn${isWishlisted ? ' activity-detail__icon-btn--wishlisted' : ''}`}
              aria-label={isWishlisted ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              onClick={handleWishlistToggle}>
              <i className={isWishlisted ? 'fa-solid fa-heart' : 'fa-regular fa-heart'} />
            </button>
          </div>
          {sortedImages.length > 1 && (
            <button type="button" className="activity-detail__gallery-all-btn"
              onClick={() => { setLightboxIdx(0); setLightboxOpen(true); }}>
              <i className="fas fa-images" />
              {isEn ? `All ${sortedImages.length} photos` : `Voir les ${sortedImages.length} photos`}
            </button>
          )}
        </div>
      </div>

      {/* ── Centred content wrapper ───────────────────────────────────────── */}
      <div className="activity-detail__content">

        {/* Info row */}
        <div className="activity-detail__info-row">
          <p className="activity-detail__breadcrumb">
            {activity.city}{activity.region ? `, ${activity.region}` : ''}
            {categoryName ? ` · ${categoryName}` : ''}
            {ratingTotal ? ` · ★ ${ratingAvg.toFixed(1)} (${ratingTotal})` : ''}
          </p>
          <h1 className="activity-detail__title">{activity.title}</h1>
          <ActivityBadges activity={activity} isEn={isEn} t={t} />
          <div className="activity-detail__quick-meta">
            <span><i className="far fa-clock" />{currentOption?.durationDisplay?.kind === 'unknown' ? t.supplier?.durationUnknown : currentOption?.durationDisplay?.kind === 'days' ? `${currentOption.durationDisplay.value} ${t.supplier?.days}` : fmtDuration(currentOption?.durationMinutes || activity.durationMinutes)}</span>
            {activity.groupSizeMax && (
              <span>
                <i className="fas fa-users" />
                {t.maxParticipants || 'Max'} {activity.groupSizeMax} {isEn ? 'people' : 'personnes'}
              </span>
            )}
            {activity.difficulty && (
              <span>
                {activity.difficulty === 'easy' ? (t.diffEasy || 'Facile')
                  : activity.difficulty === 'moderate' ? (t.diffModerate || 'Modérée')
                  : (t.diffChallenging || 'Exigeante')}
              </span>
            )}
          </div>
          <ActivityBenefits activity={activity} isEn={isEn} t={t} />
          <ActivitySupplierContent activity={activity} option={currentOption} />
        </div>

        {/* ── Two-column layout ─────────────────────────────────────────── */}
        <div className="activity-detail__layout">

          {/* Left — tabs + content */}
          <div className="activity-detail__main">

            <div
              className="activity-detail__tabs"
              role="tablist"
              aria-label={isEn ? 'Activity information' : "Informations sur l'activité"}
            >
              {(['apercu', 'inclus', 'conditions'] as Tab[]).map(tab => (
                <button
                  key={tab}
                  id={`activity-tab-${tab}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab}
                  aria-controls={`activity-panel-${tab}`}
                  className={`activity-detail__tab-btn${activeTab === tab ? ' activity-detail__tab-btn--active' : ''}`}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab === 'apercu'
                    ? (t.tabApercu || 'Aperçu')
                    : tab === 'inclus'
                    ? (t.tabInclus || 'Inclus')
                    : (t.tabConditions || 'Conditions')}
                </button>
              ))}
            </div>

            <div className="activity-detail__tab-content">

              <div
                id="activity-panel-apercu"
                role="tabpanel"
                aria-labelledby="activity-tab-apercu"
                hidden={activeTab !== 'apercu'}
              >
                  {activity.descriptionLong && (
                    <div className="activity-detail__section">
                      <p className="activity-detail__description">{activity.descriptionLong}</p>
                    </div>
                  )}

                  <ActivityHighlights activity={activity} isEn={isEn} t={t} />
                  <ActivityVisitedPlaces activity={activity} isEn={isEn} t={t} />

                  {activity.meetingPoint?.address && (
                    <div className="activity-detail__section">
                      <h2>
                        <i className="fas fa-location-dot activity-detail__section-icon" />
                        {currentOption?.meetingMode === 'direct_entry' ? t.supplier?.directEntry : (t.meetingPointTitle || 'Point de rendez-vous')}
                      </h2>
                      <p className="activity-detail__meeting-address">{activity.meetingPoint.address}</p>
                      {meetingInstructions && (
                        <p className="activity-detail__meeting-notes">{meetingInstructions}</p>
                      )}
                    </div>
                  )}

                  {activity.scheduleTemplate?.weeklyPattern?.length ? (
                    <div className="activity-detail__section">
                      <h2>{t.scheduleTitle || 'Horaires'}</h2>
                      <div className="activity-detail__schedule-grid">
                        {activity.scheduleTemplate.weeklyPattern.map((p, i) => (
                          <div key={i} className="activity-detail__schedule-day">
                            <div className="activity-detail__schedule-day-label">{dayLabels[p.dayOfWeek]}</div>
                            <div className="activity-detail__schedule-times">{p.times.join(' · ')}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Packs / formules — shown in the page core, revealed once a date is picked */}
                  {packs && (
                    <div className="activity-detail__section activity-detail__packs">
                      <div className="activity-detail__packs-head">
                        <h2>{t.chooseOption || (isEn ? 'Choose an option' : 'Choisir une formule')}</h2>
                        {dateChosen && (
                          <span className="activity-detail__packs-count">
                            {options.length}{' '}
                            {options.length > 1
                              ? (t.packsAvailable || (isEn ? 'available' : 'disponibles'))
                              : (t.packsAvailableOne || (isEn ? 'available' : 'disponible'))}
                          </span>
                        )}
                      </div>
                      <p className="activity-detail__packs-sub">
                        {t.packsSubtitle || (isEn
                          ? 'Select the offer that suits you best.'
                          : "Sélectionnez l'offre qui vous convient le mieux.")}
                      </p>
                      {!dateChosen ? (
                        <div className="activity-detail__packs-locked">
                          <i className="far fa-calendar" />
                          <span>
                            {isEn
                              ? 'Select a date to see the available options.'
                              : 'Sélectionnez une date pour afficher les formules disponibles.'}
                          </span>
                        </div>
                      ) : (
                        <div className="activity-detail__pack-list">
                          {options.map(o => {
                            const active = String(o._id) === String(selectedOptionId);
                            const popular = String(o._id) === String(defaultPackId);
                            const op = optionPrice(activity, o._id);
                            const gp = op.basis === 'per_group';
                            const u = op.amount;
                            const oldU = null;
                            return (
                              <button
                                type="button"
                                key={o._id}
                                className={`activity-detail__pack-row${active ? ' activity-detail__pack-row--active' : ''}`}
                                onClick={() => setSelectedOptionId(o._id)}
                                aria-pressed={active}
                              >
                                <div className="activity-detail__pack-row-head">
                                  {popular
                                    ? <span className="activity-detail__pack-badge">{t.mostPopular || (isEn ? 'Most popular' : 'Le plus populaire')}</span>
                                    : <span />}
                                  <span className="activity-detail__pack-radio" aria-hidden="true" />
                                </div>

                                <h3 className="activity-detail__pack-title">
                                  {o.name}
                                  {gp && (
                                    <span className="activity-detail__pack-privacy">
                                      {isEn ? 'Private' : 'Privé'}
                                    </span>
                                  )}
                                </h3>
                                {o.description && (
                                  <p className="activity-detail__pack-desc">{o.description}</p>
                                )}

                                <div className="activity-detail__pack-divider" />

                                <div className="activity-detail__pack-foot">
                                  <div className="activity-detail__pack-pricing">
                                    {(oldU || discBadge) && (
                                      <div className="activity-detail__pack-compare">
                                        {oldU && <span className="activity-detail__old-price">{fmtPrice(oldU)}</span>}
                                        {discBadge && <span className="activity-detail__disc-badge">{discBadge}</span>}
                                      </div>
                                    )}
                                    <div className="activity-detail__pack-price-now">
                                      <strong>{u == null ? '—' : fmtPrice(u)}</strong>
                                      <small>
                                        {gp
                                          ? (isEn
                                              ? `total${op.included ? ` · up to ${op.included} guests` : ''}`
                                              : `prix total${op.included ? ` · jusqu'à ${op.included} pers` : ''}`)
                                          : `/ ${isEn ? 'pers' : 'pers'}`}
                                      </small>
                                    </div>
                                  </div>
                                  <span className={`activity-detail__pack-cta${active ? ' activity-detail__pack-cta--active' : ''}`}>
                                    {active
                                      ? (t.optSelected || (isEn ? 'Selected' : 'Sélectionné'))
                                      : (t.optChoose || (isEn ? 'Choose' : 'Choisir'))}
                                    <i className="fas fa-arrow-right" />
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {activity.guides?.length ? (
                    <div className="activity-detail__section">
                      <h2>{t.guidesTitle || 'Vos guides'}</h2>
                      {activity.guides.map(g => (
                        <div key={g._id} className="activity-detail__guide">
                          {g.photoUrl
                            ? <img src={g.photoUrl} alt={g.fullName} className="activity-detail__guide-photo" />
                            : <span className="activity-detail__guide-fallback">{g.fullName.charAt(0)}</span>}
                          <div>
                            <div className="activity-detail__guide-name">{g.fullName}</div>
                            {g.yearsExperience ? (
                              <div className="activity-detail__guide-exp">
                                {g.yearsExperience} {t.yearsExperience || "ans d'expérience"}
                              </div>
                            ) : null}
                            {g.bio && <p className="activity-detail__guide-bio">{g.bio}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
              </div>

              <div
                id="activity-panel-inclus"
                role="tabpanel"
                aria-labelledby="activity-tab-inclus"
                hidden={activeTab !== 'inclus'}
              >
                  {(displayedIncludes.length || displayedExcludes.length) ? (
                    <div className="activity-detail__section">
                      <div className="activity-detail__inc-grid">
                        <div>
                          <h3 className="activity-detail__inc-label activity-detail__inc-label--yes">
                            ✓ {t.includes || 'Inclus'}
                          </h3>
                          <ul className="activity-detail__list">
                            {displayedIncludes.map((s, i) => <li key={i}>{s}</li>)}
                          </ul>
                        </div>
                        <div>
                          <h3 className="activity-detail__inc-label activity-detail__inc-label--no">
                            ✗ {t.excludes || 'Non inclus'}
                          </h3>
                          <ul className="activity-detail__list">
                            {displayedExcludes.map((s, i) => <li key={i}>{s}</li>)}
                          </ul>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {activity.whatToBring?.length ? (
                    <div className="activity-detail__section">
                      <h2>{t.whatToBring || 'À apporter'}</h2>
                      <ul className="activity-detail__list">
                        {activity.whatToBring.map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  ) : null}

                  <ActivityOnSiteFees activity={activity} isEn={isEn} t={t} />
              </div>

              <div
                id="activity-panel-conditions"
                role="tabpanel"
                aria-labelledby="activity-tab-conditions"
                hidden={activeTab !== 'conditions'}
              >
                  <ActivityRestrictionsBlock activity={activity} isEn={isEn} t={t} />

                  {activity.cancellationPolicy ? (
                    <div className="activity-detail__section">
                      <h2>{t.cancellationTitle || "Politique d'annulation"}</h2>
                      <p className="activity-detail__cancel-text">
                        {cancelPolicyFull(activity.cancellationTerms?.fullRefundHoursBefore != null ? activity.cancellationTerms : activity.cancellationPolicy, isEn)}
                      </p>
                    </div>
                  ) : null}

                  {activity.waiverRequired && (
                    <div className="activity-detail__section">
                      <p className="activity-detail__cancel-text">
                        {isEn
                          ? 'A liability waiver is required for this activity.'
                          : 'Une décharge de responsabilité est requise pour cette activité.'}
                      </p>
                    </div>
                  )}
              </div>

            </div>
          </div>

          {/* Right — booking card */}
          <aside className="activity-detail__booking">
            <p className="activity-detail__price-from">{t.priceGroup || 'À partir de'}</p>
            <div className="activity-detail__price-now">
              {unitPrice == null ? '—' : fmtPrice(unitPrice)}
              {isPrivatePack ? (
                <span className="activity-detail__price-unit">
                  {isEn
                    ? ` /person${privateMax ? ` · private, up to ${privateMax}` : ''}`
                    : ` /pers${privateMax ? ` · privé, jusqu'à ${privateMax}` : ''}`}
                </span>
              ) : (packs || activity.pricingModel === 'per_person') && (
                <span className="activity-detail__price-unit">
                  /{isEn ? 'person' : 'par personne'}
                </span>
              )}
              {discBadge && <span className="activity-detail__disc-badge">{discBadge}</span>}
            </div>

            {/* Selected pack (chosen in the page core, under Horaires) */}
            {packs && dateChosen && currentOption && (
              <div className="activity-detail__selected-pack">
                <span className="activity-detail__selected-pack-label">{isEn ? 'Option' : 'Formule'}</span>
                <span className="activity-detail__selected-pack-name">{currentOption.name}</span>
              </div>
            )}

            <div className="activity-detail__field">
              <label>{t.selectDate || 'Sélectionner la Date'}</label>
              <input
                type="date"
                className="activity-detail__date-input"
                value={selectedDate}
                min={todayISO()}
                onChange={e => { setSelectedDate(e.target.value); setDateChosen(true); }}
              />
            </div>

            <div className="activity-detail__field">
              <label>{t.selectTime || "Sélectionner l'Heure"}</label>
              <select
                className="activity-detail__time-select"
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

            <div className="activity-detail__field">
              <label>{t.participantCount || 'Nombre de Participants'}</label>
              <div
                className={`activity-detail__counter${bounds.fixed ? ' activity-detail__counter--locked' : ''}`}
                title={fixedHint || undefined}
              >
                <button
                  type="button"
                  onClick={() => setParticipants(p => Math.max(bounds.min, p - 1))}
                  disabled={bounds.fixed || participants <= bounds.min}
                >−</button>
                <span className="activity-detail__counter-value">{participants}</span>
                <button
                  type="button"
                  onClick={() => setParticipants(p => Math.min(bounds.max, p + 1))}
                  disabled={bounds.fixed || participants >= bounds.max}
                >+</button>
              </div>
              {fixedHint && <p className="activity-detail__counter-hint">{fixedHint}</p>}
              {isPrivatePack && !fixedHint && (
                <p className="activity-detail__counter-hint">
                  {isEn
                    ? `Private option — one price for the whole group${privateMax ? ` (up to ${privateMax} guests)` : ''}.`
                    : `Formule privée — un seul prix pour tout le groupe${privateMax ? ` (jusqu'à ${privateMax} personnes)` : ''}.`}
                </p>
              )}
            </div>

            {(quote?.lines || []).map((line, i) => (
              <div className="activity-detail__price-line" key={`${line.kind}-${line.label}-${i}`}>
                <span>
                  {line.kind === 'addon' ? `+ ${line.label}` : line.label}
                  {line.kind !== 'addon' && line.quantity > 1 && ` — ${fmtPrice(line.unit)} × ${line.quantity}`}
                </span>
                <span>{fmtPrice(line.amount)}</span>
              </div>
            ))}

            <div className="activity-detail__total">
              <span>Total</span>
              <span className="activity-detail__total-prices">
                {compareAt && <span className="activity-detail__old-price">{fmtPrice(compareAt)}</span>}
                {totalPrice == null ? (quoteLoading ? '…' : '—') : fmtPrice(totalPrice)}
              </span>
            </div>

            {quoteError && (
              <p className="activity-detail__season-note" role="alert">{quoteError}</p>
            )}

            {seasonNote && (
              <p className="activity-detail__season-note">
                <i className="far fa-calendar-check" /> {seasonNote}
              </p>
            )}

            <button
              type="button"
              className="activity-detail__reserve-btn"
              disabled={!groupOk || (packs && !dateChosen)}
              onClick={() => requireAuth(goToCheckout)}
            >
              {packs && !dateChosen
                ? (isEn ? 'Select a date' : 'Sélectionnez une date')
                : (t.bookNow || 'Réserver')}
            </button>

            {activity.cancellationPolicy && (
              <p className="activity-detail__cancel-note">
                <i className="far fa-check-circle" />
                {cancelPolicyShort(activity.cancellationTerms?.fullRefundHoursBefore != null ? activity.cancellationTerms : activity.cancellationPolicy, isEn)}
              </p>
            )}
          </aside>
        </div>

        {/* ── Reviews ────────────────────────────────────────────────── */}
        <ActivityReviews activity={activity} isEn={isEn} t={t} />
      </div>

      <ActivityAuthModal
        show={authOpen}
        onHide={() => { setAuthOpen(false); pendingActionRef.current = null; }}
        onSuccess={onAuthSuccess}
      />

      <ActivityCrossSell
        city={activity.city}
        title={t.crossSell?.alsoInCity || `Autres activités à ${activity.city}`}
        subtitle={t.crossSell?.alsoInCitySub || "Découvrez d'autres expériences proposées dans la même ville."}
        limit={4}
      />
      <VehicleCrossSellRow city={activity.city} />

      {/* ── Lightbox ──────────────────────────────────────────────────────── */}
      {lightboxOpen && sortedImages.length > 0 && (
        <div className="activity-detail__lightbox" onClick={() => setLightboxOpen(false)}>
          <button type="button" className="activity-detail__lb-close" onClick={() => setLightboxOpen(false)}>
            <i className="fas fa-times" />
          </button>
          <div className="activity-detail__lb-counter">{lightboxIdx + 1} / {sortedImages.length}</div>
          <button type="button" className="activity-detail__lb-arrow activity-detail__lb-arrow--prev"
            onClick={e => { e.stopPropagation(); setLightboxIdx(i => (i - 1 + sortedImages.length) % sortedImages.length); }}>
            <i className="fas fa-chevron-left" />
          </button>
          <div className="activity-detail__lb-stage" onClick={e => e.stopPropagation()}>
            <img src={resolveActivityImg(sortedImages[lightboxIdx].url)} alt={activityImageAlt(activity, sortedImages[lightboxIdx])} />
          </div>
          <button type="button" className="activity-detail__lb-arrow activity-detail__lb-arrow--next"
            onClick={e => { e.stopPropagation(); setLightboxIdx(i => (i + 1) % sortedImages.length); }}>
            <i className="fas fa-chevron-right" />
          </button>
          {sortedImages.length > 1 && (
            <div className="activity-detail__lb-strip" onClick={e => e.stopPropagation()}>
              {sortedImages.map((img, i) => (
                <button key={i} type="button"
                  className={`activity-detail__lb-thumb${i === lightboxIdx ? ' activity-detail__lb-thumb--active' : ''}`}
                  onClick={() => setLightboxIdx(i)}>
                  <img src={resolveActivityImg(img.url)} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ActivityDetails;
