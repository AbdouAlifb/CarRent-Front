import { useParams } from 'react-router';
import { paths } from '@/app/paths';
import { useShell } from '@/app/shell/ShellContext';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink, EmptyState, Icon, Skeleton } from '@/design-system';
import { formatDayLong } from '@/lib/format';
import { useBlogPost } from '@/services/queries';
import { Seo } from '@/components/seo/Seo';
import { articleJsonLd } from '../seo';
import styles from './BlogPostPage.module.css';

/** One article (`/blog/blog-details/:blogId`). */
export default function BlogPostPage() {
  const { blogId = '' } = useParams();
  const { data: post, isPending, isError } = useBlogPost(blogId);
  useShell({ title: post?.category ?? 'Article' });

  if (isPending) {
    return (
      <div className="l-wrap m-page" aria-busy="true" aria-label="Chargement de l'article">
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
        <Seo title="Article introuvable" path={paths.blogPost(blogId)} noindex />
        <EmptyState
          icon="alert"
          look="card"
          title="Cet article est introuvable"
          actions={<ButtonLink to={paths.blog}>Tous les articles</ButtonLink>}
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
          Tous les articles
        </ButtonLink>
        <PageHeader
          eyebrow={`${post.category} · ${formatDayLong(post.date)} · ${post.readingMinutes} min`}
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
