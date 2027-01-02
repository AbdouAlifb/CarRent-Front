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
import { useOnlineCars, usePlatformConfig } from '@/services/queries';
import {
  airportPath,
  CAR_CITIES,
  carCityPath,
  carSubPage,
  categoryPath,
  cityCategories,
  inCategory,
  thinCategories,
  isMainCity,
  type LandingCategory,
  type MainCity,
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
import { airportFaq, airportName, airportSeo, categoryFaq, categorySeo, cityName, liveJsonLd } from '../seo';

/** How many cars a sub-page shows (the cheapest first); «Voir à mes dates» opens them all in the results. */
const SHOWN = 12;

/**
 * The pages under a main city (Decision 114): its airport page (`/location-voiture/<city>/<airport slug>`) and its
 * category pages (`/location-voiture/<city>/<automatique|suv-4x4|economique|luxe>`), and their English URLs
 * (`/en/car-rental/<city>/<airport|automatic|suv-4x4|economy|luxury>`). Anything else under a city: «Page introuvable».
 */
export default function CarSubPage() {
  return <CarSubRoute lang="fr" />;
}

export function EnglishCarSubPage() {
  return <CarSubRoute lang="en" />;
}

function CarSubRoute({ lang }: { lang: Locale }) {
  const { citySlug, pageSlug } = useParams();
  const page = carSubPage(citySlug, pageSlug, lang);
  if (!page) return <LandingNotFound />;
  return page.kind === 'airport' ? (
    <AirportView c={page.city} lang={lang} />
  ) : (
    <CategoryView c={page.city} cat={page.category} lang={lang} />
  );
}

/** The vehicle search follows the page's city (like the city page). */
function useFollowCity(c: MainCity) {
  const { update } = useVehicleSearch();
  useEffect(() => {
    update({ city: c.city, kind: 'car' });
  }, [c, update]);
}

/**
 * «Location de voiture à l’aéroport {aéroport}»: the city's live numbers and cars, the airport texts, what to prepare,
 * questions, links to the city, its categories and the other airports.
 */
function AirportView({ c, lang }: { c: MainCity; lang: Locale }) {
  const t = useT(messages);
  useFollowCity(c);
  const online = useOnlineCars(c.city);
  const config = usePlatformConfig();
  const city = cityName(c, t);
  const airport = airportName(c, t);
  const seo = airportSeo(c, t, lang);
  const cars = online.data?.vehicles;
  const from = cars?.[0]?.pricePerDay ?? null;
  // Free delivery first: those deliver to the airport at no cost when the agency serves it.
  const shown = cars && [...cars].sort((a, b) => Number(b.freeDelivery) - Number(a.freeDelivery)).slice(0, SHOWN);
  const thin = thinCategories(c, cars);
  const live = liveJsonLd({ name: t('airport.link', { airport }), shown: shown ?? [] });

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
        eyebrow={t('airport.eyebrow')}
        title={t.rich('airport.title', { airport, serif: (x) => <span className="t-serif">{x}</span> })}
        lead={t.rich('airport.lead', { city, airport, code: c.airport })}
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

      <LandingSection
        title={t.rich('airport.rail.title', { city })}
        aside={<span className="t-small t-muted">{t('airport.rail.hint')}</span>}
      >
        <LandingCars
          list={shown}
          isError={online.isError}
          onRetry={() => void online.refetch()}
          empty={t.rich('car.rail.empty', { city })}
        />
      </LandingSection>

      <TravellersBlock city={city} airport={airport} cars={cars} config={config.data} />

      <LandingCopy
        blocks={[
          { title: t('airport.intro.title', { airport }), text: t(`airport.${c.slug}.intro`) },
          { title: t('airport.arrival.title'), text: t(`airport.${c.slug}.arrival`) },
          { title: t('airport.night.title'), text: t(`airport.${c.slug}.night`) },
          { title: t('airport.road.title'), text: t(`airport.${c.slug}.road`) },
          { title: t('airport.prepare.title'), text: t('airport.prepare.text') },
        ]}
      />

      <AppDownloadCard page="landing" className={styles.section} />

      <LandingFaq items={airportFaq(c, t)} />

      <LandingLinks
        title={t('airport.city.title', { city })}
        links={[
          { to: carCityPath(c, lang), label: t('car.others.link', { city }) },
          ...cityCategories(c)
            .filter((cat) => !thin.has(cat.key))
            .map((cat) => ({
              to: categoryPath(c, cat, lang),
              label: t(`category.${cat.key}.link`, { city }),
            })),
        ]}
      />
      <LandingLinks
        title={t('airport.others.title')}
        links={CAR_CITIES.filter(isMainCity)
          .filter((o) => o.slug !== c.slug)
          .map((o) => ({ to: airportPath(o, lang), label: t('airport.link', { airport: airportName(o, t) }) }))}
      />
    </div>
  );
}

/**
 * «Location de voiture {catégorie} à {ville}»: the city's cars of that category (no dates, cheapest first) with their
 * live count and lowest price, the city × category text, questions, links to the city, its airport and other types.
 */
function CategoryView({ c, cat, lang }: { c: MainCity; cat: LandingCategory; lang: Locale }) {
  const t = useT(messages);
  useFollowCity(c);
  const online = useOnlineCars(c.city);
  const city = cityName(c, t);
  const seo = categorySeo(c, cat, t, lang);
  const cars = online.data?.vehicles.filter((v) => inCategory(cat.key, v));
  const from = cars?.[0]?.pricePerDay ?? null;
  const shown = cars?.slice(0, SHOWN);
  const live = liveJsonLd({ name: t(`category.${cat.key}.link`, { city }), shown: shown ?? [] });
  // Too few cars to be indexed (MIN_CATEGORY_CARS): known from the build-time data, then from the live data.
  const thin = thinCategories(c, online.data?.vehicles);

  return (
    <div className="l-wrap m-page">
      <Seo
        title={seo.title}
        description={seo.description}
        path={seo.path}
        alternates={seo.alternates}
        jsonLd={seo.jsonLd}
        noindex={thin.has(cat.key)}
      />
      <JsonLd data={live} />
      <PageHeader
        eyebrow={t('car.others.link', { city })}
        title={t.rich(`category.${cat.key}.title`, { city, serif: (x) => <span className="t-serif">{x}</span> })}
        lead={t(`cat.${c.slug}.${cat.key}.lead`)}
        aside={
          <div className={styles.headAside}>
            <LandingStats cars={cars?.length} from={from} loading={online.isPending} />
            <ButtonLink
              to={cityResultsUrl(c.city, { categorySlug: cat.results.slug, transmission: cat.results.transmission })}
            >
              {t('category.cta')}
              <Icon name="arrowRight" size={17} strokeWidth={2.2} />
            </ButtonLink>
          </div>
        }
      />

      <LandingSection title={t.rich('category.list.title', { city })}>
        <LandingCars
          list={shown}
          isError={online.isError}
          onRetry={() => void online.refetch()}
          empty={t.rich('category.list.empty', { city })}
        />
      </LandingSection>

      <LandingCopy
        blocks={[{ title: t(`category.${cat.key}.about`, { city }), text: t(`cat.${c.slug}.${cat.key}`) }]}
      />

      <LandingFaq items={categoryFaq(c, cat, t)} />

      <LandingLinks
        title={t('category.others.title', { city })}
        links={[
          ...cityCategories(c)
            .filter((o) => o.key !== cat.key && !thin.has(o.key))
            .map((o) => ({ to: categoryPath(c, o, lang), label: t(`category.${o.key}.link`, { city }) })),
          { to: carCityPath(c, lang), label: t('car.others.link', { city }) },
          { to: airportPath(c, lang), label: t('airport.link', { airport: airportName(c, t) }) },
        ]}
      />
      <LandingLinks
        title={t('car.others.title')}
        links={CAR_CITIES.filter(isMainCity)
          .filter((o) => o.slug !== c.slug && cityCategories(o).includes(cat))
          .map((o) => ({
            to: categoryPath(o, cat, lang),
            label: t(`category.${cat.key}.link`, { city: cityName(o, t) }),
          }))}
      />
    </div>
  );
}
