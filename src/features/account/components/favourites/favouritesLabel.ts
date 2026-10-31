import type { Favourites } from '@/services/domain';

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** «2 véhicules enregistrés», or «2 véhicules · 1 expérience» when both kinds are saved. */
export function favouritesLabel({ vehicles, experiences }: Favourites): string {
  if (experiences.length === 0) return plural(vehicles.length, 'véhicule enregistré', 'véhicules enregistrés');
  if (vehicles.length === 0) return plural(experiences.length, 'expérience enregistrée', 'expériences enregistrées');
  return `${plural(vehicles.length, 'véhicule', 'véhicules')} · ${plural(experiences.length, 'expérience', 'expériences')}`;
}
