import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { useFormat } from '@/app/state/preferences';
import { SignInGate } from '@/components/layout/SignInGate';
import { Seo } from '@/components/seo/Seo';
import { Button, ButtonLink, Chip, ChipGroup, EmptyState, Sheet, Skeleton, Stars, useToast } from '@/design-system';
import { ns, useT } from '@/i18n';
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
import { messages } from '../i18n';
import styles from './ReviewsPage.module.css';

/** «Mes avis» (API-RAT-6 / RAT-8; no mockup, profile patterns): summary, filters, the reviews and their deletion. */
export default function ReviewsPage() {
  const t = useT(messages);
  const tc = useT(ns.common);
  const session = useSession();
  const signedIn = !!session.data;
  const reviews = useReviews(signedIn);

  return (
    <div className="l-wrap m-page">
      <Seo title={t('reviews.seoTitle')} description={t('reviews.seoDescription')} path={paths.reviews} noindex />
      <PageHeader lead={t('reviews.lead')} accent={t('reviews.accent')}>
        {reviews.data && reviews.data.length > 0 && (
          <span className="t-muted">{t.rich('reviews.count', { count: reviews.data.length })}</span>
        )}
      </PageHeader>
      {session.isPending || (signedIn && reviews.isPending) ? (
        <div className={styles.layout} aria-busy="true" aria-label={t('reviews.loading')}>
          <Skeleton height={220} radius={26} />
          <Skeleton height={220} radius={26} />
        </div>
      ) : !signedIn ? (
        <SignInGate icon="star" title={t('reviews.gate.title')}>
          {t('reviews.gate.text')}
        </SignInGate>
      ) : reviews.isError || !reviews.data ? (
        <EmptyState
          icon="alert"
          title={t('reviews.error')}
          actions={
            <Button size="sm" onClick={() => void reviews.refetch()}>
              {tc('retry')}
            </Button>
          }
        >
          {t('checkConnection')}
        </EmptyState>
      ) : reviews.data.length === 0 ? (
        <EmptyState
          icon="star"
          title={t('reviews.empty.title')}
          actions={
            <ButtonLink size="sm" to={tripsUrl('done')}>
              {t('reviews.empty.action')}
            </ButtonLink>
          }
        >
          {t('reviews.empty.text')}
        </EmptyState>
      ) : (
        <ReviewList list={reviews.data} />
      )}
    </div>
  );
}

function ReviewList({ list }: { list: Review[] }) {
  const t = useT(messages);
  const f = useFormat();
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [visible, setVisible] = useState(REVIEWS_PAGE);
  const [toDelete, setToDelete] = useState<Review | null>(null);
  const overall = useMemo(() => overallAverage(list), [list]);
  const breakdown = useMemo(() => categoryBreakdown(list), [list]);
  const filtered = useMemo(() => filterReviews(list, filter), [list, filter]);
  const shown = filtered.slice(0, visible);

  return (
    <div className={styles.layout}>
      <section className={styles.summary} aria-label={t('reviews.summary')}>
        <b className={styles.score}>{formatScore(overall, f.fixed)}</b>
        <Stars value={overall ?? 0} label={t('reviews.average')} />
        <span className="t-small t-muted">
          {t.rich('reviews.averageCount', { reviews: t('reviews.count', { count: list.length }) })}
        </span>
        <ul className={styles.bars}>
          {breakdown.map((c) => (
            <li key={c.key}>
              <span>{t(c.label)}</span>
              <span className={styles.track} aria-hidden="true">
                {/* Data-driven width. */}
                <span className={styles.fill} style={{ ['--pct' as string]: `${c.pct}%` }} />
              </span>
              <b>{formatScore(c.score, f.fixed)}</b>
            </li>
          ))}
        </ul>
      </section>

      <div>
        <ChipGroup role="group" aria-label={t('reviews.filters')} className={styles.chips}>
          {REVIEW_FILTERS.map((id) => (
            <Chip
              key={id}
              selected={filter === id}
              onClick={() => {
                setFilter(id);
                setVisible(REVIEWS_PAGE);
              }}
            >
              {t(`reviews.filter.${id}`)}
            </Chip>
          ))}
        </ChipGroup>
        {shown.length === 0 ? (
          <EmptyState icon="star" title={t('reviews.noMatch.title')}>
            {t('reviews.noMatch.text')}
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
                  <Stars value={r.average} label={t('reviews.yourRating')} />
                </div>
                {r.comment && <p className={styles.comment}>{r.comment}</p>}
                <div className={styles.foot}>
                  <span className="t-small t-muted">
                    {t.rich('reviews.published', { date: r.createdAt ? f.date(r.createdAt) : '' })}
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => setToDelete(r)}>
                    {t('reviews.delete')}
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
        {filtered.length > shown.length && (
          <div className={styles.more}>
            <Button variant="ghost" onClick={() => setVisible((v) => v + REVIEWS_PAGE)}>
              {t('reviews.more')}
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
  const t = useT(messages);
  const remove = useDeleteReview();
  const toast = useToast();
  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      eyebrow={t('reviews.seoTitle')}
      title={t('reviews.deleteTitle')}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t('reviews.keep')}
          </Button>
          <Button
            size="sm"
            loading={remove.isPending}
            onClick={() =>
              remove.mutate(review.id, {
                onSuccess: () => {
                  toast.show(t('reviews.deleted'));
                  onClose();
                },
                onError: (e) => toast.show(e.message || t('reviews.deleteError')),
              })
            }
          >
            {t('reviews.delete')}
          </Button>
        </>
      }
    >
      <p className={styles.sheetText}>
        {t.rich('reviews.deleteText', { title: review.title, b: (c) => <b>{c}</b> })}
      </p>
    </Sheet>
  );
}
