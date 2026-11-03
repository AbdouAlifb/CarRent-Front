import { useParams } from 'react-router';
import { paths } from '@/app/paths';
import { DEFAULT_EXPERIENCE_FILTERS } from '@/app/state/defaults';
import { ExperienceCard } from '@/components/cards/ExperienceCard';
import { PageHeader } from '@/components/layout/PageHeader';
import { Seo } from '@/components/seo/Seo';
import { Button, ButtonLink, EmptyState, Icon, Skeleton } from '@/design-system';
import { ns, useT, type Locale } from '@/i18n';
import { useExperiences } from '@/services/queries';
import { carCityPath, experienceCity, type LandingCity } from '../cities';
import { LandingCopy, LandingFaq, LandingLinks, LandingSection } from '../components/LandingParts';
import styles from '../components/Landing.module.css';
import { messages } from '../i18n';
import { cityName, experienceCitySeo } from '../seo';

/**
 * «Activités et expériences à {ville}» (Decision 110): the experiences of a city with its texts and questions.
 * `/activities` stays the hub of every city; this page is the city's own URL.
 */
export default function ExperienceCityPage() {
  return <ExperienceCityRoute lang="fr" />;
}

/** `/en/experiences/<slug>` (Decision 112): the same page under its English URL, shown in English. */
export function EnglishExperienceCityPage() {
  return <ExperienceCityRoute lang="en" />;
}

/** `lang`: the language of the URL (its slugs, canonical and links); the texts follow the current language. */
function ExperienceCityRoute({ lang }: { lang: Locale }) {
  const { citySlug } = useParams();
  const c = experienceCity(citySlug, lang);
  return c ? <ExperienceCityView c={c} lang={lang} /> : <UnknownCity />;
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

function ExperienceCityView({ c, lang }: { c: LandingCity; lang: Locale }) {
  const t = useT(messages);
  const tc = useT(ns.common);
  const experiences = useExperiences({ ...DEFAULT_EXPERIENCE_FILTERS, city: c.city });

  const city = cityName(c, t);
  const seo = experienceCitySeo(c, t, lang);
  const list = experiences.data;
  // Only Marrakech has experience texts today (EXPERIENCE_CITIES).
  const slug = c.slug as 'marrakech';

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
        eyebrow={t('exp.eyebrow')}
        title={t.rich('exp.title', { city, serif: (x) => <span className="t-serif">{x}</span> })}
        lead={t('exp.lead')}
        aside={
          <ButtonLink to={paths.experiences}>
            {t('exp.all')}
            <Icon name="arrowRight" size={17} strokeWidth={2.2} />
          </ButtonLink>
        }
      />

      <LandingSection title={t.rich('exp.list.title', { city })}>
        {experiences.isError ? (
          <EmptyState
            icon="alert"
            title={t('exp.list.error')}
            compact
            actions={
              <Button size="sm" onClick={() => void experiences.refetch()}>
                {tc('retry')}
              </Button>
            }
          />
        ) : list && list.length === 0 ? (
          <EmptyState icon="compass" title={t.rich('exp.list.empty', { city })} compact />
        ) : (
          <div className={styles.grid}>
            {list
              ? list.map((e) => <ExperienceCard key={e.id} experience={e} />)
              : Array.from({ length: 3 }, (_, i) => <Skeleton key={i} height={380} radius={26} />)}
          </div>
        )}
      </LandingSection>

      <LandingCopy
        blocks={[
          { title: t('exp.about.title', { city }), text: t(`city.${slug}.expIntro`) },
          { title: t('exp.around.title', { city }), text: t(`city.${slug}.expAround`) },
        ]}
      />

      <LandingFaq
        items={[
          { q: t('exp.faq.card.q'), a: t('exp.faq.card.a') },
          { q: t('exp.faq.pickup.q'), a: t('exp.faq.pickup.a') },
          { q: t('exp.faq.voucher.q'), a: t('exp.faq.voucher.a') },
          { q: t('exp.faq.cancel.q'), a: t('exp.faq.cancel.a') },
        ]}
      />

      <LandingLinks
        title={t('exp.car.title')}
        links={[{ to: carCityPath(c, lang), label: t('exp.car.link', { city }) }]}
      />
    </div>
  );
}
