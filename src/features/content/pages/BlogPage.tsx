import clsx from 'clsx';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, EmptyState, Pill, Skeleton } from '@/design-system';
import { formatDayLong } from '@/lib/format';
import { useBlogPosts } from '@/services/queries';
import { Seo } from '@/components/seo/Seo';
import styles from './BlogPage.module.css';

/** Blog list (`/blog`). Posts come from the CMS (`GET /api/blogs` in phase 4). */
export default function BlogPage() {
  const { data: posts, isPending, isError, refetch } = useBlogPosts();
  return (
    <div className="l-wrap m-page">
      <Seo
        title="Le journal Cardnd"
        description="Conseils de location, itinéraires et idées de sorties au Maroc : le blog de Cardnd."
        path={paths.blog}
      />
      <PageHeader
        eyebrow="Le journal Cardnd"
        title={
          <>
            Idées de <span className="t-serif">route</span>
          </>
        }
        lead="Conseils de conduite, itinéraires et destinations pour préparer votre voyage au Maroc."
      />
      {isPending ? (
        <div className={styles.grid} aria-busy="true" aria-label="Chargement des articles">
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.card}>
              <Skeleton height={220} radius={20} />
              <div className={styles.body}>
                <Skeleton width="40%" height={14} />
                <Skeleton height={22} />
                <Skeleton width="80%" height={16} />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon="alert"
          title="Les articles n'ont pas pu être chargés"
          actions={<Button onClick={() => void refetch()}>Réessayer</Button>}
        />
      ) : posts.length === 0 ? (
        <EmptyState icon="sparkle" title="Aucun article pour le moment">
          Revenez bientôt : de nouveaux itinéraires arrivent.
        </EmptyState>
      ) : (
        <div className={styles.grid}>
          {posts.map((p) => (
            <Link key={p.id} to={paths.blogPost(p.id)} className={clsx(styles.card, 'm-lift')}>
              <span className={styles.photo}>
                <img className="m-lift-photo" src={p.image} alt={p.imageAlt} loading="lazy" />
                <Pill tone="white" className={styles.cat}>
                  {p.category}
                </Pill>
              </span>
              <span className={styles.body}>
                <span className="t-small t-muted">
                  {formatDayLong(p.date)} · {p.readingMinutes} min de lecture
                </span>
                <span className={clsx('t-display', styles.title)}>{p.title}</span>
                <span className={styles.excerpt}>{p.excerpt}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
