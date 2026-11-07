import clsx from 'clsx';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { PageHeader } from '@/components/layout/PageHeader';
import { useFormat } from '@/app/state/preferences';
import { Button, EmptyState, Pill, Skeleton } from '@/design-system';
import { ns, useT } from '@/i18n';
import { useBlogPosts } from '@/services/queries';
import { Seo } from '@/components/seo/Seo';
import { messages } from '../i18n';
import styles from './BlogPage.module.css';

/** Blog list (`/blog`). Posts come from the CMS (`GET /api/blogs` in phase 4). */
export default function BlogPage() {
  const t = useT(messages);
  const tc = useT(ns.common);
  const f = useFormat();
  const { data: posts, isPending, isError, refetch } = useBlogPosts();
  return (
    <div className="l-wrap m-page">
      {/* Not indexed until it has posts (Decision 114): an empty blog is a thin page. */}
      <Seo
        title={t('blog.seoTitle')}
        description={t('blog.seoDescription')}
        path={paths.blog}
        noindex={!posts?.length}
      />
      <PageHeader
        eyebrow={t('blog.seoTitle')}
        title={t.rich('blog.title', { serif: (chunks) => <span className="t-serif">{chunks}</span> })}
        lead={t('blog.lead')}
      />
      {isPending ? (
        <div className={styles.grid} aria-busy="true" aria-label={t('blog.loading')}>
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
          title={t('blog.error')}
          actions={<Button onClick={() => void refetch()}>{tc('retry')}</Button>}
        />
      ) : posts.length === 0 ? (
        <EmptyState icon="sparkle" title={t('blog.empty')}>
          {t('blog.emptyText')}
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
                  {f.dayLong(p.date)} · {t('blog.reading', { minutes: p.readingMinutes })}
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
