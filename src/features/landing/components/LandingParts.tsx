import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useFormat } from '@/app/state/preferences';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { Button, EmptyState, Icon, Pill, Rail, Skeleton } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { PlatformConfig, VehicleSummary } from '@/services/domain';
import { messages } from '../i18n';
import type { FaqItem } from '../seo';
import { travellerFacts } from '../travellers';
import styles from './Landing.module.css';

/** A titled section of a landing page. */
export function LandingSection({
  title,
  aside,
  children,
}: {
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 className={clsx('t-display', styles.h2)}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** The page texts, one card per heading; a text holds one or more paragraphs (separated by a blank line). */
export function LandingCopy({ blocks }: { blocks: { title: string; text: string }[] }) {
  return (
    <section className={clsx(styles.section, styles.copy)}>
      {blocks.map((b) => (
        <article key={b.title}>
          <h2 className="t-display">{b.title}</h2>
          {b.text.split('\n\n').map((p) => (
            <p key={p}>{p}</p>
          ))}
        </article>
      ))}
    </section>
  );
}

/** Visible questions and answers (native <details>, readable without JavaScript), marked up as FAQPage by the page. */
export function LandingFaq({ items }: { items: FaqItem[] }) {
  const t = useT(messages);
  return (
    <LandingSection title={t('faq.title')}>
      <div className={styles.faq}>
        {items.map((it) => (
          <details key={it.q}>
            <summary>
              {it.q}
              <Icon name="chevronRight" size={18} strokeWidth={2.2} />
            </summary>
            <p>{it.a}</p>
          </details>
        ))}
      </div>
    </LandingSection>
  );
}

/** Crawlable links to related pages. */
export function LandingLinks({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <LandingSection title={title}>
      <nav className={styles.links} aria-label={title}>
        {links.map((l) => (
          <Link key={l.to} to={l.to}>
            {l.label}
            <Icon name="arrowRight" size={16} strokeWidth={2.2} />
          </Link>
        ))}
      </nav>
    </LandingSection>
  );
}

/** Link cards (hub: cities, airports, categories): a name and a short caption. */
export function LandingTiles({
  title,
  tiles,
}: {
  title: string;
  tiles: { to: string; label: string; caption?: string; links?: { to: string; label: string }[] }[];
}) {
  return (
    <LandingSection title={title}>
      <div className={styles.tiles}>
        {tiles.map((tile) => (
          <div key={tile.to} className={styles.tile}>
            <Link to={tile.to} className={styles.tileMain}>
              <b>{tile.label}</b>
              {tile.caption && <span className="t-mono">{tile.caption}</span>}
              <Icon name="arrowRight" size={16} strokeWidth={2.2} />
            </Link>
            {tile.links && (
              <nav className={styles.tileLinks} aria-label={tile.label}>
                {tile.links.map((l) => (
                  <Link key={l.to} to={l.to}>
                    {l.label}
                  </Link>
                ))}
              </nav>
            )}
          </div>
        ))}
      </div>
    </LandingSection>
  );
}

/**
 * The live «N voitures · N agences vérifiées · dès X / jour» of a page (only the parts it has). A sized placeholder
 * while loading (no layout shift); nothing when there is no car.
 */
export function LandingStats({
  cars,
  agencies,
  from,
  loading,
}: {
  cars?: number;
  agencies?: number;
  from?: number | null;
  loading: boolean;
}) {
  const t = useT(messages);
  const f = useFormat();
  if (loading) return <Skeleton width={260} height={34} radius={999} />;
  if (!cars) return null;
  return (
    <Pill tone="mint">
      {t.rich('stats.cars', { count: cars })}
      {agencies ? <> · {t.rich('stats.agencies', { count: agencies })}</> : null}
      {from ? <> · {t.rich('car.from', { price: f.money(from) })}</> : null}
    </Pill>
  );
}

/** Cars of a page: a rail, with skeletons, an empty state and an error state with retry. */
export function LandingCars({
  list,
  isError,
  onRetry,
  empty,
}: {
  list: readonly VehicleSummary[] | undefined;
  isError: boolean;
  onRetry: () => void;
  empty: ReactNode;
}) {
  const t = useT(messages);
  const tc = useT(ns.common);
  if (isError)
    return (
      <EmptyState
        icon="alert"
        title={t('car.rail.error')}
        compact
        actions={
          <Button size="sm" onClick={onRetry}>
            {tc('retry')}
          </Button>
        }
      />
    );
  if (list && list.length === 0) return <EmptyState icon="car" title={empty} compact />;
  return (
    <Rail>
      {list
        ? list.map((v) => <VehicleCard key={v.id} vehicle={v} inRail />)
        : Array.from({ length: 4 }, (_, i) => (
            <div key={i} className={styles.cardSk}>
              <Skeleton height="100%" radius={26} />
            </div>
          ))}
    </Rail>
  );
}

/**
 * « Vous venez de France ou d’Europe ? » (Decision 128), on the city and airport pages: price with its euro
 * equivalent, minimum length, what is paid online and at the agency, the typical deposit, documents and the airport
 * hand-over. Live facts only (`travellerFacts`); a fact without its data is left out. Amounts are MAD with « ≈ € »
 * whatever the visitor's currency, so the prerendered HTML and the first render are the same.
 */
export function TravellersBlock({
  city,
  airport,
  cars,
  config,
}: {
  city: string;
  /** The airport the city is served by; no airport card without it. */
  airport?: string;
  cars: readonly VehicleSummary[] | undefined;
  config: PlatformConfig | undefined;
}) {
  const t = useT(messages);
  const { locale } = useFormat();
  const f = travellerFacts(cars, config, locale);
  const blocks: { title: string; text: string }[] = [];
  if (f.fromMad)
    blocks.push({
      title: t('travel.price.title'),
      text: f.fromEur
        ? t('travel.price.text', { mad: f.fromMad, eur: f.fromEur })
        : t('travel.price.textMad', { mad: f.fromMad }),
    });
  if (f.minDays) blocks.push({ title: t('travel.length.title'), text: t('travel.length.text', { days: f.minDays }) });
  if (f.paymentMode) blocks.push({ title: t('travel.pay.title'), text: t(`travel.pay.${f.paymentMode}`) });
  blocks.push({
    title: t('travel.deposit.title'),
    text: !f.depositMad
      ? t('travel.deposit.textNone')
      : f.depositEur
        ? t('travel.deposit.text', { mad: f.depositMad, eur: f.depositEur, city })
        : t('travel.deposit.textMad', { mad: f.depositMad, city }),
  });
  blocks.push({ title: t('travel.docs.title'), text: t('travel.docs.text') });
  if (airport) blocks.push({ title: t('travel.airport.title'), text: t('travel.airport.text', { airport }) });

  return (
    <LandingSection
      title={t('travel.title')}
      aside={<span className="t-small t-muted">{t('travel.lead', { city })}</span>}
    >
      <div className={clsx(styles.copy, styles.travel)}>
        {blocks.map((b) => (
          <article key={b.title}>
            <h3 className="t-display">{b.title}</h3>
            <p>{b.text}</p>
          </article>
        ))}
      </div>
    </LandingSection>
  );
}
