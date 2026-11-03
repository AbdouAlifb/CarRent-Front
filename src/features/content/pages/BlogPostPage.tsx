import { useParams } from 'react-router';
import { paths } from '@/app/paths';
import { useShell } from '@/app/shell/ShellContext';
import { PageHeader } from '@/components/layout/PageHeader';
import { useFormat } from '@/app/state/preferences';
import { ButtonLink, EmptyState, Icon, Skeleton } from '@/design-system';
import { ns, useT } from '@/i18n';
import { useBlogPost } from '@/services/queries';
import { Seo } from '@/components/seo/Seo';
import { articleJsonLd } from '../seo';
import { messages } from '../i18n';
import styles from './BlogPostPage.module.css';

/** One article (`/blog/blog-details/:blogId`). */
export default function BlogPostPage() {
  const t = useT(messages);
  const ts = useT(ns.shell);
  const f = useFormat();
  const { blogId = '' } = useParams();
  const { data: post, isPending, isError } = useBlogPost(blogId);
  useShell({ title: post?.category ?? ts('title.article') });

  if (isPending) {
    return (
      <div className="l-wrap m-page" aria-busy="true" aria-label={t('post.loading')}>
        <div className={styles.column}>
          <Skeleton width={160} height={14} />
          <Skeleton height={56} radius={14} />
          <Skeleton height={380} radius={28} />
        </div>
      </div>
    );
  }
  if (isError) {
    return (
      <div className="l-wrap m-page">
        <Seo title={t('post.notFoundSeo')} path={paths.blogPost(blogId)} noindex />
        <EmptyState
          icon="alert"
          look="card"
          title={t('post.notFound')}
          actions={<ButtonLink to={paths.blog}>{t('post.all')}</ButtonLink>}
        />
      </div>
    );
  }
  return (
    <article className="l-wrap m-page">
      <Seo
        title={post.title}
        description={post.excerpt}
        path={paths.blogPost(post.id)}
        image={post.image || undefined}
        jsonLd={articleJsonLd(post)}
      />
      <div className={styles.column}>
        <ButtonLink to={paths.blog} variant="ghost" size="sm" className={styles.back}>
          <Icon name="chevronLeft" size={16} strokeWidth={2.2} />
          {t('post.all')}
        </ButtonLink>
        <PageHeader
          eyebrow={t('blog.meta', {
            category: post.category,
            date: f.dayLong(post.date),
            minutes: post.readingMinutes,
          })}
          title={post.title}
          lead={post.excerpt}
        />
        <img className={styles.cover} src={post.image} alt={post.imageAlt} />
        <div className={styles.text}>
          {post.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </div>
    </article>
  );
}
