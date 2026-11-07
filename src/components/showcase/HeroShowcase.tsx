import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Icon, Pill, Skeleton } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { Tone } from '@/services/domain';
import styles from './HeroShowcase.module.css';

const SLIDE = [styles.sl1, styles.sl2, styles.sl3];
const BAR = [styles.gb1, styles.gb2, styles.gb3];

export interface ShowcaseSlide {
  id: string;
  image: string;
  imageAlt: string;
  /** `contain`: a vehicle cut-out on the studio stage; `cover`: a photo filling it (experiences). */
  fit: 'contain' | 'cover';
  title: string;
  subtitle: ReactNode;
  badge?: { label: string; tone: Tone } | null;
  /** Formatted amount, with the words around it («dès» … «/ pers.»); no price row when absent. */
  price?: { amount: string; before?: string; after?: string };
}

interface Props {
  /** Head line after the live dot («Disponibles maintenant · Marrakech»). */
  live: ReactNode;
  ariaLabel: string;
  /** Up to three slides; undefined while loading (skeleton). Three slides rotate every 4 s. */
  slides: ShowcaseSlide[] | undefined;
  note: ReactNode;
  onOpen: () => void;
}

/** Hero card (`.show`) of the vehicles and experiences heroes: rotating slides with progress bars. Hover pauses it. */
export function HeroShowcase({ live, ariaLabel, slides = [], note, onOpen }: Props) {
  const tc = useT(ns.common);
  const rotating = slides.length === 3;
  return (
    <button type="button" className={styles.show} onClick={onOpen} aria-label={ariaLabel}>
      <span className={styles.head}>
        <span className={styles.live}>
          <span className={clsx(styles.dot, 'm-live')} />
          {live}
        </span>
        {rotating && (
          <span className={styles.bars} aria-hidden="true">
            {BAR.map((cls) => (
              <span key={cls} className={styles.bar}>
                <span className={cls} />
              </span>
            ))}
          </span>
        )}
      </span>
      <span className={styles.slides}>
        {slides.length === 0 && (
          <span className={styles.slide}>
            <Skeleton className={styles.stageSk} width="auto" height={186} radius={22} />
          </span>
        )}
        {(rotating ? slides : slides.slice(0, 1)).map((s, i) => (
          <span key={s.id} className={clsx(styles.slide, rotating && SLIDE[i])}>
            <span className={clsx(styles.stage, s.fit === 'cover' && styles.cover)}>
              {/* The next slides only show after 4 s: no build-time preload competing with the hero image. */}
              <img src={s.image} alt={s.imageAlt} loading={i === 0 ? undefined : 'lazy'} />
            </span>
            <span className={styles.info}>
              <span className={styles.top}>
                <span className={styles.nameBox}>
                  <b className={clsx('t-display', styles.name)}>{s.title}</b>
                  <span className="t-small t-muted">{s.subtitle}</span>
                </span>
                {s.badge && <Pill tone={s.badge.tone}>{s.badge.label}</Pill>}
              </span>
              <span className={styles.bottom}>
                <span>
                  {s.price?.before && (
                    <span className={clsx('t-small t-muted', styles.priceBefore)}>{s.price.before}</span>
                  )}
                  {s.price && <b className={clsx('t-display', styles.price)}>{s.price.amount}</b>}
                  {s.price?.after && <span className="t-small t-muted">{s.price.after}</span>}
                </span>
                <span className={styles.see}>
                  {tc('see')}
                  <Icon name="arrowRight" size={16} strokeWidth={2.2} />
                </span>
              </span>
            </span>
          </span>
        ))}
      </span>
      <span className={styles.note}>
        <span className={styles.noteIc}>
          <Icon name="lock" size={17} strokeWidth={2} />
        </span>
        <span className={styles.noteText}>{note}</span>
      </span>
    </button>
  );
}
