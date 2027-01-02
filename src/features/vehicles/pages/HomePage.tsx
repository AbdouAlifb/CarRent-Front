import { DEFAULT_EXPERIENCE_FILTERS } from '@/app/state/defaults';
import { AppDownloadCard } from '@/components/app/AppDownloadCard';
import { Seo } from '@/components/seo/Seo';
import { homeDescription, homeJsonLd, homeTitle } from '@/features/content/seo';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { useExperiences, useFeaturedVehicles, usePlatformConfig } from '@/services/queries';
import { AvailableRail } from '../components/home/AvailableRail';
import { CategoryTiles } from '../components/home/CategoryTiles';
import { Destinations } from '../components/home/Destinations';
import { ExperiencesTeaser } from '../components/home/ExperiencesTeaser';
import { HomeHero } from '../components/home/HomeHero';
import { HowItWorks } from '../components/home/HowItWorks';
import { PartnerBlock } from '../components/home/PartnerBlock';
import styles from './HomePage.module.css';

/** Vehicles home (screen 01): hero + search bar, categories, available rail, how it works, app card, experiences, destinations, partner. */
export default function HomePage() {
  const { search } = useVehicleSearch();
  const featured = useFeaturedVehicles(search.city);
  const config = usePlatformConfig();
  const activities = config.data?.activitiesEnabled === true;
  const experiences = useExperiences(DEFAULT_EXPERIENCE_FILTERS);

  return (
    <div className="m-page">
      <Seo title={homeTitle()} exactTitle description={homeDescription()} path="/" jsonLd={homeJsonLd()} />
      <HomeHero featured={featured.data} />
      <CategoryTiles headingClassName={styles.h2} />
      <AvailableRail
        vehicles={featured.data}
        isError={featured.isError}
        onRetry={() => void featured.refetch()}
        headingClassName={styles.h2}
      />
      <HowItWorks headingClassName={styles.h2} />
      <AppDownloadCard page="home" className="l-wrap l-section" />
      {activities && !experiences.isError && <ExperiencesTeaser experiences={experiences.data?.slice(0, 3)} />}
      <Destinations headingClassName={styles.h2} />
      <PartnerBlock />
    </div>
  );
}
