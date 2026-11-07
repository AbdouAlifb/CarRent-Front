import { paths } from '@/app/paths';
import { usePreferences } from '@/app/state/preferences';
import { PageHeader } from '@/components/layout/PageHeader';
import { JsonLd } from '@/components/seo/JsonLd';
import { Seo } from '@/components/seo/Seo';
import { ButtonLink, Icon } from '@/design-system';
import { useT, type Locale } from '@/i18n';
import { useOnlineCars } from '@/services/queries';
import {
  airportPath,
  CAR_CITIES,
  carCityPath,
  categoryPath,
  cityCategories,
  isMainCity,
  LANDING_CATEGORIES,
  type MainCity,
} from '../cities';
import {
  LandingCars,
  LandingCopy,
  LandingFaq,
  LandingSection,
  LandingStats,
  LandingTiles,
} from '../components/LandingParts';
import styles from '../components/Landing.module.css';
import { messages } from '../i18n';
import { airportName, cityName, hubFaq, hubSeo, liveJsonLd } from '../seo';

/** How many of the cheapest cars of the country the hub shows. */
const RAIL = 8;

/**
 * «Location de voiture au Maroc» (Decision 114): the national hub. Live «N voitures · N agences vérifiées · dès X»,
 * the cheapest cars online, links to every city, airport and city × category page, how booking works, documents,
 * deposit and delivery, questions. No vehicle search change: the hub is not a city.
 */
export default function HubPage() {
  return <HubView lang="fr" />;
}

/** `/en/car-rental/morocco` (Decision 112). */
export function EnglishHubPage() {
  return <HubView lang="en" />;
}

function HubView({ lang }: { lang: Locale }) {
  const t = useT(messages);
  const { currency } = usePreferences();
  const online = useOnlineCars(null);
  const seo = hubSeo(t, lang);
  const cars = online.data?.vehicles;
  const from = cars?.[0]?.pricePerDay ?? null;
  const shown = cars?.slice(0, RAIL);
  const mains = CAR_CITIES.filter(isMainCity);
  const live = liveJsonLd({
    name: t('hub.name'),
    path: seo.path,
    shown: shown ?? [],
    offer: cars && from !== null && currency === 'MAD' ? { count: cars.length, lowPrice: from } : undefined,
  });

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
        eyebrow={t('hub.eyebrow')}
        title={t.rich('hub.title', { serif: (x) => <span className="t-serif">{x}</span> })}
        lead={t('hub.lead')}
        aside={
          <div className={styles.headAside}>
            <LandingStats cars={cars?.length} agencies={online.data?.agencies} from={from} loading={online.isPending} />
            <ButtonLink to={paths.results}>
              {t('hub.cta')}
              <Icon name="arrowRight" size={17} strokeWidth={2.2} />
            </ButtonLink>
          </div>
        }
      />

      <LandingTiles
        title={t('hub.cities.title')}
        tiles={CAR_CITIES.map((c) => ({
          to: carCityPath(c, lang),
          label: cityName(c, t),
          // The code of the city's own airport (not the nearest one's: Kénitra, Meknès).
          caption: c.airportCity ? undefined : c.airport,
        }))}
      />

      <LandingSection title={t('hub.rail.title')}>
        <LandingCars
          list={shown}
          isError={online.isError}
          onRetry={() => void online.refetch()}
          empty={t('hub.rail.empty')}
        />
      </LandingSection>

      <LandingTiles
        title={t('hub.airports.title')}
        tiles={mains.map((c: MainCity) => ({
          to: airportPath(c, lang),
          label: t('airport.name', { airport: airportName(c, t) }),
          caption: c.airport,
        }))}
      />

      <LandingTiles
        title={t('hub.categories.title')}
        tiles={LANDING_CATEGORIES.map((cat) => {
          const cities = mains.filter((c) => cityCategories(c).includes(cat));
          return {
            to: categoryPath(cities[0] as MainCity, cat, lang),
            label: t(`category.${cat.key}.name`),
            links: cities.map((c) => ({ to: categoryPath(c, cat, lang), label: cityName(c, t) })),
          };
        })}
      />

      <LandingCopy
        blocks={[
          { title: t('hub.how.1.title'), text: t('hub.how.1.text') },
          { title: t('hub.how.2.title'), text: t('hub.how.2.text') },
          { title: t('hub.how.3.title'), text: t('hub.how.3.text') },
          { title: t('hub.intro.title'), text: t('hub.intro.text') },
          { title: t('hub.choose.title'), text: t('hub.choose.text') },
          { title: t('hub.roads.title'), text: t('hub.roads.text') },
          { title: t('hub.rules.title'), text: t('hub.rules.text') },
          { title: t('hub.docs.title'), text: t('hub.docs.text') },
          { title: t('hub.deposit.title'), text: t('hub.deposit.text') },
          { title: t('hub.delivery.title'), text: t('hub.delivery.text') },
        ]}
      />

      <LandingFaq items={hubFaq(t)} />
    </div>
  );
}
