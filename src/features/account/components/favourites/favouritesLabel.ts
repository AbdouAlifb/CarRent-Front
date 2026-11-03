import type { Favourites } from '@/services/domain';
import type { AccountT } from '../../i18n';

/** «2 véhicules enregistrés», or «2 véhicules · 1 expérience» when both kinds are saved (in the language of `t`). */
export function favouritesLabel({ vehicles, experiences }: Favourites, t: AccountT): string {
  if (experiences.length === 0) return t('favourites.savedVehicles', { count: vehicles.length });
  if (vehicles.length === 0) return t('favourites.savedExperiences', { count: experiences.length });
  return `${t('favourites.vehicles', { count: vehicles.length })} · ${t('favourites.experiences', { count: experiences.length })}`;
}
