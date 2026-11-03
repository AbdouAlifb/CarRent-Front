import { useEffect } from 'react';
import { useParams } from 'react-router';
import { paths, resultsUrl } from '@/app/paths';
import { useFormat } from '@/app/state/preferences';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { PageHeader } from '@/components/layout/PageHeader';
import { Seo } from '@/components/seo/Seo';
import { Button, ButtonLink, EmptyState, Icon, Pill, Rail, Skeleton } from '@/design-system';
import { ns, useT, type Locale } from '@/i18n';
import { useFeaturedVehicles, usePlatformConfig, useVehicleCategories } from '@/services/queries';
import { CAR_CITIES, carCity, carCityPath, experienceCity, experienceCityPath, type LandingCity } from '../cities';
import { LandingCopy, LandingFaq, LandingLinks, LandingSection } from '../components/LandingParts';
import styles from '../components/Landing.module.css';
import { messages } from '../i18n';
import { carCitySeo, cityName } from '../seo';

/**
 * «Location de voiture à {ville}» (Decision 110): a new indexable URL per city of the registry, with the city's
 * texts, the cars online there (live), questions and links to the other cities. The vehicle search follows the
 * page's city, so the cards and «Voir les voitures disponibles» open that city.
 */
export default function CarCityPage() {
  return <CarCityRoute lang="fr" />;
}

/** `/en/car-rental/<slug>` (Decision 112): the same page under its English URL, shown in English. */
export function EnglishCarCityPage() {
  return <CarCityRoute lang="en" />;
}

/** `lang`: the language of the URL (its slugs, canonical and links); the texts follow the current language. */
function CarCityRoute({ lang }: { lang: Locale }) {
  const { citySlug } = useParams();
  const c = carCity(citySlug, lang);
  return c ? <CarCityView c={c} lang={lang} /> : <UnknownCity />;
}

/** An unknown slug: «Page introuvable», never indexed (no data query). */
function UnknownCity() {
  const tc = useT(ns.common);
  const ts = useT(ns.shell);
  return (
    <div className="l-wrap m-page">
      <Seo title={ts('title.notFound')} noindex />
      <EmptyState
        icon="pin"
        title={ts('title.notFound')}
        actions={<ButtonLink to={paths.home}>{tc('backHome')}</ButtonLink>}
      />
    </div>
  );
}

function CarCityView({ c, lang }: { c: LandingCity; lang: Locale }) {
  const t = useT(messages);
  const tc = useT(ns.common);
  const f = useFormat();
  const { search, update } = useVehicleSearch();
  const vehicles = useFeaturedVehicles(c.city);
  const categories = useVehicleCategories('car', c.city);
  const config = usePlatformConfig();

  useEffect(() => {
    update({ city: c.city, kind: 'car' });
  }, [c, update]);

  const city = cityName(c, t);
  const airport = t(`city.${c.slug}.airport`);
  const seo = carCitySeo(c, t, lang);
  const list = vehicles.data;
  // «dès»: the lowest category «dès» price of the city (the home tiles' server prices, display only).
  const prices = (categories.data ?? []).map((x) => x.fromPrice).filter((p) => p > 0);
  const from = prices.length ? Math.min(...prices) : null;
  const searchHere = resultsUrl({ ...search, city: c.city, kind: 'car' });
  const exp = experienceCity(c.slug) && config.data?.activitiesEnabled === true;

  return (
    <div className="l-wrap m-page">
      <Seo
        title={seo.title}
        description={seo.description}
        path={seo.path}
        alternates={seo.alternates}
        jsonLd={seo.jsonLd}
      />
      <PageHeader
        eyebrow={t('car.eyebrow')}
        title={t.rich('car.title', { city, serif: (x) => <span className="t-serif">{x}</span> })}
        lead={t.rich('car.lead', { city })}
        aside={
          <div className={styles.headAside}>
            {from !== null && <Pill tone="lime">{t.rich('car.from', { price: f.money(from) })}</Pill>}
            <ButtonLink to={searchHere}>
              {t('car.cta')}
              <Icon name="arrowRight" size={17} strokeWidth={2.2} />
            </ButtonLink>
          </div>
        }
      />

      <LandingSection title={t.rich('car.rail.title', { city })}>
        {vehicles.isError ? (
          <EmptyState
            icon="alert"
            title={t('car.rail.error')}
            compact
            actions={
              <Button size="sm" onClick={() => void vehicles.refetch()}>
                {tc('retry')}
              </Button>
            }
          />
        ) : list && list.length === 0 ? (
          <EmptyState icon="car" title={t.rich('car.rail.empty', { city })} compact />
        ) : (
          <Rail>
            {list
              ? list.map((v) => <VehicleCard key={v.id} vehicle={v} inRail />)
              : Array.from({ length: 4 }, (_, i) => (
                  <div key={i} className={styles.cardSk}>
                    <Skeleton height="100%" radius={26} />
                  </div>
                ))}
          </Rail>
        )}
      </LandingSection>

      <LandingCopy
        blocks={[
          { title: t('car.about.title', { city }), text: t(`city.${c.slug}.intro`) },
          { title: t('car.airport.title', { airport }), text: t(`city.${c.slug}.airportText`) },
          { title: t('car.around.title', { city }), text: t(`city.${c.slug}.around`) },
        ]}
      />

      <LandingFaq
        items={[
          { q: t('car.faq.price.q', { city }), a: t('car.faq.price.a') },
          { q: t('car.faq.airport.q', { airport }), a: t('car.faq.airport.a', { airport, code: c.airport }) },
          { q: t('car.faq.card.q'), a: t('car.faq.card.a') },
          { q: t('car.faq.docs.q', { city }), a: t('car.faq.docs.a') },
          { q: t('car.faq.cancel.q'), a: t('car.faq.cancel.a') },
        ]}
      />

      {exp && (
        <LandingLinks
          title={t('car.experiences.title', { city })}
          links={[{ to: experienceCityPath(c, lang), label: t('car.experiences.link', { city }) }]}
        />
      )}
      <LandingLinks
        title={t('car.others.title')}
        links={CAR_CITIES.filter((o) => o.slug !== c.slug).map((o) => ({
          to: carCityPath(o, lang),
          label: t('car.others.link', { city: cityName(o, t) }),
        }))}
      />
    </div>
  );
}
