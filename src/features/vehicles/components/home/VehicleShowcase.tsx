import { useMoney } from '@/app/state/preferences';
import { HeroShowcase, type ShowcaseSlide } from '@/components/showcase/HeroShowcase';
import { ns, useT } from '@/i18n';
import type { VehicleSummary } from '@/services/domain';
import { messages } from '../../i18n';
import { pickShowcase, showcaseBadge } from './showcase';

interface Props {
  city: string;
  vehicles: VehicleSummary[] | undefined;
  onOpen: () => void;
}

/** Vehicles hero card: three available vehicles of the search city (`pickShowcase`), opening the results. */
export function VehicleShowcase({ city, vehicles, onOpen }: Props) {
  const money = useMoney();
  const t = useT(messages);
  const tk = useT(ns.components);
  const slides = vehicles?.length
    ? pickShowcase(vehicles).map((v): ShowcaseSlide => ({
        id: v.id,
        image: v.image,
        imageAlt: v.name,
        fit: 'contain',
        title: v.name,
        subtitle: t.rich('specs', { transmission: v.transmission, fuel: v.fuel, count: v.seats }),
        badge: showcaseBadge(v, tk('vehicle.freeDelivery')),
        price: { amount: money(v.pricePerDay), after: t('perDay') },
      }))
    : undefined;
  return (
    <HeroShowcase
      live={t.rich('showcase.live', { city })}
      ariaLabel={t('showcase.open', { city })}
      slides={slides}
      note={t.rich('showcase.note', { b: (c) => <b>{c}</b> })}
      onOpen={onOpen}
    />
  );
}
