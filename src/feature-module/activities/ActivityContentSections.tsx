import React from 'react';
import { Activity, ActivityBadge, ActivitySeededReview } from './types';

/**
 * The structured content the supplier wizard authors and the public payload already
 * carries — highlights, visited places, on-site fees, restrictions, badges, reviews.
 *
 * It lives beside `ActivityDetails` rather than inside it because the detail page was
 * already 790 lines and none of this needs the page's state: every block is a pure
 * function of the activity. Each one renders nothing at all when its field is empty,
 * so a sparse listing looks deliberate instead of gappy.
 *
 * Until 2026-08-30 the storefront read none of these fields while the mobile app read
 * most of them — the same booking, described two different ways depending on the
 * device. Anything added here should be added to `Cardnd_Mobile` too.
 */

type L = { isEn: boolean; t: Record<string, any> };

const money = (amountMinor?: number, currency = 'MAD', isEn = false) => {
  const value = (Number(amountMinor) || 0) / 100;
  return new Intl.NumberFormat(isEn ? 'en-MA' : 'fr-MA', {
    style: 'currency', currency: currency || 'MAD', maximumFractionDigits: 0,
  }).format(value);
};

// ─── Badges + at-a-glance benefits ────────────────────────────────────────────
const BADGE_LABEL: Record<ActivityBadge, { fr: string; en: string; icon: string }> = {
  top_sale:    { fr: 'Meilleure vente',  en: 'Top seller',  icon: 'fas fa-fire' },
  most_booked: { fr: 'Le plus réservé',  en: 'Most booked', icon: 'fas fa-bolt' },
};

export const ActivityBadges: React.FC<{ activity: Activity } & L> = ({ activity, isEn }) => {
  const badges = activity.badges || [];
  if (!badges.length) return null;
  return (
    <div className="activity-detail__badges">
      {badges.map(badge => {
        const label = BADGE_LABEL[badge];
        if (!label) return null;
        return (
          <span key={badge} className="activity-detail__badge">
            <i className={label.icon} /> {isEn ? label.en : label.fr}
          </span>
        );
      })}
    </div>
  );
};

/**
 * The four things a client scans for before reading anything: am I picked up, do I skip
 * the queue, can I have it to myself, and is it run in my language.
 */
export const ActivityBenefits: React.FC<{ activity: Activity } & L> = ({ activity, isEn }) => {
  const items: Array<{ icon: string; label: string }> = [];
  if (activity.pickupIncluded) {
    items.push({ icon: 'fas fa-van-shuttle', label: isEn ? 'Hotel pickup included' : 'Prise en charge incluse' });
  }
  if (activity.skipTheLine) {
    items.push({ icon: 'fas fa-forward', label: isEn ? 'Skip the line' : "Coupe-file" });
  }
  if (activity.privateAvailable) {
    items.push({ icon: 'fas fa-user-group', label: isEn ? 'Private option available' : 'Formule privée disponible' });
  }
  if (activity.languages?.length) {
    items.push({
      icon: 'fas fa-language',
      label: `${isEn ? 'Guided in' : 'Animée en'} ${activity.languages.join(', ')}`,
    });
  }
  if (!items.length) return null;

  return (
    <ul className="activity-detail__benefits">
      {items.map((item, i) => (
        <li key={i}><i className={item.icon} />{item.label}</li>
      ))}
    </ul>
  );
};

// ─── Aperçu ───────────────────────────────────────────────────────────────────
export const ActivityHighlights: React.FC<{ activity: Activity } & L> = ({ activity, isEn, t }) => {
  if (!activity.highlights?.length) return null;
  return (
    <div className="activity-detail__section">
      <h2>
        <i className="fas fa-star activity-detail__section-icon" />
        {t.highlightsTitle || (isEn ? 'Highlights' : 'Points forts')}
      </h2>
      <ul className="activity-detail__list activity-detail__list--check">
        {activity.highlights.map((line, i) => <li key={i}>{line}</li>)}
      </ul>
    </div>
  );
};

export const ActivityVisitedPlaces: React.FC<{ activity: Activity } & L> = ({ activity, isEn, t }) => {
  if (!activity.visitedPlaces?.length) return null;
  return (
    <div className="activity-detail__section">
      <h2>
        <i className="fas fa-route activity-detail__section-icon" />
        {t.visitedPlacesTitle || (isEn ? 'What you will see' : 'Ce que vous allez voir')}
      </h2>
      <div className="activity-detail__chips">
        {activity.visitedPlaces.map(place => (
          <span key={place.id} className="activity-detail__chip">{place.label}</span>
        ))}
      </div>
    </div>
  );
};

// ─── Inclus ───────────────────────────────────────────────────────────────────
/**
 * Fees the client settles on site. Declared by the supplier precisely so that they are
 * never discovered at the meeting point, so they are shown BEFORE payment, next to what
 * the price does cover.
 */
export const ActivityOnSiteFees: React.FC<{ activity: Activity } & L> = ({ activity, isEn, t }) => {
  if (!activity.onSiteFees?.length) return null;
  return (
    <div className="activity-detail__section">
      <h2>
        <i className="fas fa-wallet activity-detail__section-icon" />
        {t.onSiteFeesTitle || (isEn ? 'To pay on site' : 'À régler sur place')}
      </h2>
      <p className="activity-detail__section-note">
        {isEn
          ? 'Not included in the online price — payable directly to the provider.'
          : "Non compris dans le prix payé en ligne — à régler directement au prestataire."}
      </p>
      <ul className="activity-detail__fees">
        {activity.onSiteFees.map((fee, i) => (
          <li key={i}>
            <span>
              {fee.label}
              {fee.condition && <small> — {fee.condition}</small>}
              {fee.mandatory && (
                <em className="activity-detail__fee-flag">
                  {isEn ? 'mandatory' : 'obligatoire'}
                </em>
              )}
            </span>
            <strong>{fee.onRequest ? (isEn ? 'Price on request' : 'Prix sur demande') : money(fee.amountMinor, fee.currency, isEn)} {fee.unit}{fee.minimumParticipants ? ` · min. ${fee.minimumParticipants}` : ''}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
};

// ─── Conditions ───────────────────────────────────────────────────────────────
const PET_POLICY: Record<string, { fr: string; en: string }> = {
  unspecified: { fr: 'Animaux : politique à confirmer avec le prestataire', en: 'Pets: please confirm the policy with the provider' },
  assistance_only: { fr: 'Chiens d’assistance uniquement', en: 'Assistance dogs only' },
  allowed:     { fr: 'Animaux acceptés',            en: 'Pets allowed' },
  not_allowed: { fr: 'Animaux non acceptés',        en: 'Pets not allowed' },
  on_request:  { fr: 'Animaux acceptés sur demande', en: 'Pets allowed on request' },
};

export const ActivityRestrictionsBlock: React.FC<{ activity: Activity } & L> = ({ activity, isEn, t }) => {
  const r = activity.restrictions;
  const hasAny = !!r && (
    r.notSuitableFor?.length || r.notAllowed?.length || r.mandatoryItems?.length || r.petPolicy
  );
  if (!hasAny) return null;

  const groups: Array<{ title: string; items: string[] }> = [];
  if (r?.notSuitableFor?.length) {
    groups.push({ title: isEn ? 'Not suitable for' : 'Déconseillé à', items: r.notSuitableFor });
  }
  if (r?.notAllowed?.length) {
    groups.push({ title: isEn ? 'Not allowed' : 'Non autorisé', items: r.notAllowed });
  }
  if (r?.mandatoryItems?.length) {
    groups.push({ title: isEn ? 'You must bring' : 'À apporter obligatoirement', items: r.mandatoryItems });
  }

  return (
    <div className="activity-detail__section">
      <h2>
        <i className="fas fa-circle-exclamation activity-detail__section-icon" />
        {t.restrictionsTitle || (isEn ? 'Good to know' : 'À savoir avant de réserver')}
      </h2>
      {groups.map((group, i) => (
        <div key={i} className="activity-detail__restriction-group">
          <h3 className="activity-detail__inc-label">{group.title}</h3>
          <ul className="activity-detail__list">
            {group.items.map((item, j) => <li key={j}>{item}</li>)}
          </ul>
        </div>
      ))}
      {r?.petPolicy && (
        <p className="activity-detail__section-note">
          {PET_POLICY[r.petPolicy]?.[isEn ? 'en' : 'fr']}
        </p>
      )}
    </div>
  );
};

// ─── Reviews ──────────────────────────────────────────────────────────────────
const initialsOf = (name: string) => (name || '?').trim().charAt(0).toUpperCase();

const Stars: React.FC<{ rating: number }> = ({ rating }) => (
  <span className="activity-detail__stars" aria-label={`${rating}/5`}>
    {[1, 2, 3, 4, 5].map(n => (
      <i key={n} className={n <= Math.round(rating) ? 'fas fa-star' : 'far fa-star'} />
    ))}
  </span>
);

const ReviewCard: React.FC<{ review: ActivitySeededReview; isEn: boolean }> = ({ review, isEn }) => (
  <article className="activity-detail__review">
    <div className="activity-detail__review-head">
      <span className="activity-detail__review-avatar">{initialsOf(review.authorName)}</span>
      <div>
        <div className="activity-detail__review-author">{review.authorName}</div>
        {review.authorCountry && (
          <div className="activity-detail__review-country">{review.authorCountry}</div>
        )}
      </div>
      <Stars rating={review.rating} />
    </div>
    {review.comment && <p className="activity-detail__review-text">{review.comment}</p>}
    {review.date && (
      <time className="activity-detail__review-date">
        {new Date(review.date).toLocaleDateString(isEn ? 'en-GB' : 'fr-MA', {
          month: 'long', year: 'numeric',
        })}
      </time>
    )}
  </article>
);

/**
 * The reviews block used to be a heading with nothing under it — the payload had
 * carried `seededReviews[]` since 2026-08-20 and the page never read it.
 */
export const ActivityReviews: React.FC<{ activity: Activity } & L> = ({ activity, isEn, t }) => {
  const reviews = activity.seededReviews || [];
  // `displayRating` is the blended figure (real + editorial); fall back to the raw stats
  // for a payload written before it existed.
  const rating = activity.displayRating?.avg ?? activity.ratingStats?.avg ?? 0;
  const total = activity.displayRating?.total ?? activity.ratingStats?.total ?? 0;
  if (!total && !reviews.length) return null;

  return (
    <section className="activity-detail__reviews">
      <div className="activity-detail__reviews-header">
        <h2 className="activity-detail__reviews-title">
          {t.reviewsTitle || (isEn ? 'Reviews & ratings' : 'Avis & Notes')}
        </h2>
        {total > 0 && (
          <div className="activity-detail__reviews-score">
            <strong>{rating.toFixed(1)}</strong>
            <Stars rating={rating} />
            <span>
              {total} {isEn ? (total > 1 ? 'reviews' : 'review') : (total > 1 ? 'avis' : 'avis')}
            </span>
          </div>
        )}
      </div>
      {reviews.length > 0 && (
        <div className="activity-detail__reviews-grid">
          {reviews.map((review, i) => <ReviewCard key={i} review={review} isEn={isEn} />)}
        </div>
      )}
    </section>
  );
};
