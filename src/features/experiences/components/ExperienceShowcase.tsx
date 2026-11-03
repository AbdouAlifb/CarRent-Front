import { useFormat } from '@/app/state/preferences';
import { HeroShowcase, type ShowcaseSlide } from '@/components/showcase/HeroShowcase';
import { ns, useT } from '@/i18n';
import type { ExperienceSummary } from '@/services/domain';
import { messages } from '../i18n';
import { pickExperienceShowcase } from '../showcase';

interface Props {
  city: string;
  experiences: ExperienceSummary[] | undefined;
  onOpen: () => void;
}

/** Experiences hero card, the twin of the vehicles one: three experiences of the city (`pickExperienceShowcase`). */
export function ExperienceShowcase({ city, experiences, onOpen }: Props) {
  const t = useT(messages);
  const tk = useT(ns.components);
  const f = useFormat();
  const picked = experiences ? pickExperienceShowcase(experiences) : [];
  const slides = picked.length
    ? picked.map((e): ShowcaseSlide => ({
        id: e.id,
        image: e.image,
        imageAlt: e.imageAlt,
        fit: 'cover',
        title: e.title,
        subtitle: t('showcase.meta', { duration: e.duration, group: e.groupLabel }),
        badge: e.category ? { label: e.category, tone: 'sand' } : null,
        price:
          e.fromPrice === null
            ? undefined
            : {
                before: tk('experience.from'),
                amount: f.money(e.fromPrice),
                after: ` ${e.priceUnit === 'vehicle' ? tk('experience.perVehicle') : tk('experience.perPerson')}`,
              },
      }))
    : undefined;
  return (
    <HeroShowcase
      live={t('showcase.live', { city })}
      ariaLabel={t('showcase.open', { city })}
      slides={slides}
      note={t.rich('showcase.note', { b: (c) => <b>{c}</b> })}
      onOpen={onOpen}
    />
  );
}
