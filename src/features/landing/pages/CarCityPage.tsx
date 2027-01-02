import { useEffect } from 'react';
import { useParams } from 'react-router';
import { cityResultsUrl } from '@/app/paths';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { PageHeader } from '@/components/layout/PageHeader';
import { AppDownloadCard } from '@/components/app/AppDownloadCard';
import { JsonLd } from '@/components/seo/JsonLd';
import { Seo } from '@/components/seo/Seo';
import { ButtonLink, Icon } from '@/design-system';
import { useT, type Locale } from '@/i18n';
import { useFeaturedVehicles, useOnlineCars, usePlatformConfig } from '@/services/queries';
import {
  airportCityOf,
  airportPath,
  CAR_CITIES,
  carCity,
  carCityPath,
  categoryPath,
  cityCategories,
  experienceCity,
  experienceCityPath,
  hubPath,
  isMainCity,
  thinCategories,
  type LandingCity,
} from '../cities';
import {
  LandingCars,
  LandingCopy,
  LandingFaq,
  LandingLinks,
  LandingSection,
  LandingStats,
  TravellersBlock,
} from '../components/LandingParts';
import { LandingNotFound } from '../components/LandingNotFound';
import styles from '../components/Landing.module.css';
import { messages } from '../i18n';
import { airportName, carCitySeo, cityFaq, cityName, liveJsonLd } from '../seo';

/**
 * «Location de voiture à {ville}» (Decisions 110, 114): a new indexable URL per city of the registry, with the city's
 * texts, its live numbers and cars (no dates), questions, and links to its airport and category pages, the hub and
 * the other cities. The vehicle search follows the page's city.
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
  return c ? <CarCityView c={c} lang={lang} /> : <LandingNotFound />;
}

function CarCityView({ c, lang }: { c: LandingCity; lang: Locale }) {
  const t = useT(messages);
  const { update } = useVehicleSearch();
  const featured = useFeaturedVehicles(c.city);
  const online = useOnlineCars(c.city);
  const config = usePlatformConfig();

  useEffect(() => {
    update({ city: c.city, kind: 'car' });
  }, [c, update]);

  const city = cityName(c, t);
  const airport = airportName(c, t);
  const seo = carCitySeo(c, t, lang);
  const cars = online.data?.vehicles;
  const from = cars?.[0]?.pricePerDay ?? null;
  const exp = experienceCity(c.slug) && config.data?.activitiesEnabled === true;
  const airportCity = airportCityOf(c);
  const thin = thinCategories(c, cars);
  const more = [
    ...(airportCity
      ? [
          {
            to: airportPath(airportCity, lang),
            label: t('airport.link', { airport: airportName(airportCity, t) }),
          },
        ]
      : []),
    // Not the category pages too thin to be indexed (MIN_CATEGORY_CARS), once the city's cars are known.
    ...(isMainCity(c)
      ? cityCategories(c)
          .filter((cat) => !thin.has(cat.key))
          .map((cat) => ({
            to: categoryPath(c, cat, lang),
            label: t(`category.${cat.key}.link`, { city }),
          }))
      : []),
  ];
  const live = liveJsonLd({ name: t('car.others.link', { city }), shown: featured.data ?? [] });

  return (
    <div className="l-wrap m-page">
      <Seo
        title={seo.title}
        description={seo.description}
        path={seo.path}
        alternates={seo.alternates}
        jsonLd={seo.jsonLd}
      />
      <JsonLd data={live} />
      <PageHeader
        eyebrow={t('car.eyebrow')}
        title={t.rich('car.title', { city, serif: (x) => <span className="t-serif">{x}</span> })}
        lead={t.rich('car.lead', { city })}
        aside={
          <div className={styles.headAside}>
            <LandingStats cars={cars?.length} agencies={online.data?.agencies} from={from} loading={online.isPending} />
            <ButtonLink to={cityResultsUrl(c.city)}>
              {t('car.cta')}
              <Icon name="arrowRight" size={17} strokeWidth={2.2} />
            </ButtonLink>
          </div>
        }
      />

      <LandingSection title={t.rich('car.rail.title', { city })}>
        <LandingCars
          list={featured.data}
          isError={featured.isError}
          onRetry={() => void featured.refetch()}
          empty={t.rich('car.rail.empty', { city })}
        />
      </LandingSection>

      <TravellersBlock
        city={city}
        airport={airportCity ? airportName(airportCity, t) : undefined}
        cars={cars}
        config={config.data}
      />

      <LandingCopy
        blocks={[
          { title: t('car.about.title', { city }), text: t(`city.${c.slug}.intro`) },
          { title: t('car.airport.title', { airport }), text: t(`city.${c.slug}.airportText`) },
          { title: t('car.driving.title', { city }), text: t(`city.${c.slug}.driving`) },
          { title: t('car.around.title', { city }), text: t(`city.${c.slug}.around`) },
          { title: t('car.itineraries.title', { city }), text: t(`city.${c.slug}.itineraries`) },
          { title: t('car.tips.title', { city }), text: t(`city.${c.slug}.tips`) },
        ]}
      />

      {more.length > 0 && <LandingLinks title={t('car.more.title')} links={more} />}

      <AppDownloadCard page="landing" className={styles.section} />

      <LandingFaq items={cityFaq(c, t)} />

      {exp && (
        <LandingLinks
          title={t('car.experiences.title', { city })}
          links={[{ to: experienceCityPath(c, lang), label: t('car.experiences.link', { city }) }]}
        />
      )}
      <LandingLinks
        title={t('car.others.title')}
        links={[
          ...CAR_CITIES.filter((o) => o.slug !== c.slug).map((o) => ({
            to: carCityPath(o, lang),
            label: t('car.others.link', { city: cityName(o, t) }),
          })),
          { to: hubPath(lang), label: t('car.hub.link') },
        ]}
      />
    </div>
  );
}
