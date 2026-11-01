import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { SignInGate } from '@/components/layout/SignInGate';
import { Seo } from '@/components/seo/Seo';
import { Button, ButtonLink, Chip, ChipGroup, EmptyState, Sheet, Skeleton, Stars, useToast } from '@/design-system';
import type { Review } from '@/services/domain';
import { useDeleteReview, useReviews, useSession } from '@/services/queries';
import {
  categoryBreakdown,
  filterReviews,
  formatScore,
  overallAverage,
  REVIEW_FILTERS,
  REVIEWS_PAGE,
  type ReviewFilter,
} from '../components/reviews/reviewsSummary';
import { PageHeader } from '../components/shared/PageHeader';
import { tripsUrl } from '../components/trips/tripsTab';
import styles from './ReviewsPage.module.css';

const reviewDate = (iso: string) => (iso ? format(parseISO(iso), 'd MMMM yyyy', { locale: fr }) : '');

/** «Mes avis» (API-RAT-6 / RAT-8; no mockup, profile patterns): summary, filters, the reviews and their deletion. */
export default function ReviewsPage() {
  const session = useSession();
  const signedIn = !!session.data;
  const reviews = useReviews(signedIn);

  return (
    <div className="l-wrap m-page">
      <Seo title="Mes avis" description="Les avis que vous avez laissés après vos locations Cardnd." path={paths.reviews} noindex />
      <PageHeader lead="Mes" accent="avis">
        {reviews.data && reviews.data.length > 0 && (
          <span className="t-muted">
            {reviews.data.length} avis
          </span>
        )}
      </PageHeader>
      {session.isPending || (signedIn && reviews.isPending) ? (
        <div className={styles.layout} aria-busy="true" aria-label="Chargement de vos avis">
          <Skeleton height={220} radius={26} />
          <Skeleton height={220} radius={26} />
        </div>
      ) : !signedIn ? (
        <SignInGate icon="star" title="Vos avis">
          Connectez-vous pour retrouver les avis laissés après vos locations.
        </SignInGate>
      ) : reviews.isError || !reviews.data ? (
        <EmptyState
          icon="alert"
          title="Impossible de charger vos avis"
          actions={
            <Button size="sm" onClick={() => void reviews.refetch()}>
              Réessayer
            </Button>
          }
        >
          Vérifiez votre connexion, puis réessayez.
        </EmptyState>
      ) : reviews.data.length === 0 ? (
        <EmptyState
          icon="star"
          title="Vous n’avez pas encore laissé d’avis"
          actions={
            <ButtonLink size="sm" to={tripsUrl('done')}>
              Voir mes voyages
            </ButtonLink>
          }
        >
          Après une location terminée, notez-la depuis Mes voyages : votre avis aide les autres voyageurs.
        </EmptyState>
      ) : (
        <ReviewList list={reviews.data} />
      )}
    </div>
  );
}

function ReviewList({ list }: { list: Review[] }) {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [visible, setVisible] = useState(REVIEWS_PAGE);
  const [toDelete, setToDelete] = useState<Review | null>(null);
  const overall = useMemo(() => overallAverage(list), [list]);
  const breakdown = useMemo(() => categoryBreakdown(list), [list]);
  const filtered = useMemo(() => filterReviews(list, filter), [list, filter]);
  const shown = filtered.slice(0, visible);

  return (
    <div className={styles.layout}>
      <section className={styles.summary} aria-label="Résumé de vos avis">
        <b className={styles.score}>{formatScore(overall)}</b>
        <Stars value={overall ?? 0} label="Note moyenne donnée" />
        <span className="t-small t-muted">Note moyenne donnée · {list.length === 1 ? '1 avis' : `${list.length} avis`}</span>
        <ul className={styles.bars}>
          {breakdown.map((c) => (
            <li key={c.key}>
              <span>{c.label}</span>
              <span className={styles.track} aria-hidden="true">
                {/* Data-driven width. */}
                <span className={styles.fill} style={{ ['--pct' as string]: `${c.pct}%` }} />
              </span>
              <b>{formatScore(c.score)}</b>
            </li>
          ))}
        </ul>
      </section>

      <div>
        <ChipGroup role="group" aria-label="Filtrer vos avis" className={styles.chips}>
          {REVIEW_FILTERS.map((f) => (
            <Chip
              key={f.id}
              selected={filter === f.id}
              onClick={() => {
                setFilter(f.id);
                setVisible(REVIEWS_PAGE);
              }}
            >
              {f.label}
            </Chip>
          ))}
        </ChipGroup>
        {shown.length === 0 ? (
          <EmptyState icon="star" title="Aucun avis ne correspond à ce filtre">
            Essayez un autre filtre pour retrouver vos avis.
          </EmptyState>
        ) : (
          <div className={styles.grid}>
            {shown.map((r) => (
              <article key={r.id} className={styles.card}>
                <div className={styles.head}>
                  <span className={styles.thumb}>
                    <img src={r.image} alt="" />
                  </span>
                  <div className={styles.id}>
                    <h2 className={styles.title}>
                      {r.vehicleId ? <Link to={paths.vehicle(r.vehicleId)}>{r.title}</Link> : r.title}
                    </h2>
                    {r.agencyLine && <span className="t-small t-muted">{r.agencyLine}</span>}
                  </div>
                  <Stars value={r.average} label="Votre note" />
                </div>
                {r.comment && <p className={styles.comment}>{r.comment}</p>}
                <div className={styles.foot}>
                  <span className="t-small t-muted">Avis publié le {reviewDate(r.createdAt)}</span>
                  <Button variant="ghost" size="sm" onClick={() => setToDelete(r)}>
                    Supprimer
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
        {filtered.length > shown.length && (
          <div className={styles.more}>
            <Button variant="ghost" onClick={() => setVisible((v) => v + REVIEWS_PAGE)}>
              Afficher plus d’avis
            </Button>
          </div>
        )}
      </div>
      {toDelete && <DeleteReviewSheet review={toDelete} onClose={() => setToDelete(null)} />}
    </div>
  );
}

/** Confirmation before deleting (no native confirm(), Decision 38). */
function DeleteReviewSheet({ review, onClose }: { review: Review; onClose: () => void }) {
  const remove = useDeleteReview();
  const toast = useToast();
  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      eyebrow="Mes avis"
      title="Supprimer cet avis ?"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Garder
          </Button>
          <Button
            size="sm"
            loading={remove.isPending}
            onClick={() =>
              remove.mutate(review.id, {
                onSuccess: () => {
                  toast.show('Avis supprimé.');
                  onClose();
                },
                onError: (e) => toast.show(e.message || 'La suppression de l’avis a échoué.'),
              })
            }
          >
            Supprimer
          </Button>
        </>
      }
    >
      <p className={styles.sheetText}>
        Votre avis sur <b>{review.title}</b> ne sera plus visible. Cette action est définitive.
      </p>
    </Sheet>
  );
}
