/**
 * Photos of the home destination tiles («Partout où vous atterrissez»), by city. `cars-by-city` only returns city
 * names, so the photo is chosen here. Unsplash photos (free licence, see `assets/images/destinations/CREDITS.md`),
 * self-hosted as WebP in two widths. A city without a photo of its own keeps the tinted tile: a wrong landmark is
 * worse than none.
 */
import agadir640 from '@/assets/images/destinations/agadir-640.webp';
import agadir1280 from '@/assets/images/destinations/agadir-1280.webp';
import airport640 from '@/assets/images/destinations/airport-640.webp';
import airport1280 from '@/assets/images/destinations/airport-1280.webp';
import casablanca640 from '@/assets/images/destinations/casablanca-640.webp';
import casablanca1280 from '@/assets/images/destinations/casablanca-1280.webp';
import dakhla640 from '@/assets/images/destinations/dakhla-640.webp';
import dakhla1280 from '@/assets/images/destinations/dakhla-1280.webp';
import essaouira640 from '@/assets/images/destinations/essaouira-640.webp';
import essaouira1280 from '@/assets/images/destinations/essaouira-1280.webp';
import fes640 from '@/assets/images/destinations/fes-640.webp';
import fes1280 from '@/assets/images/destinations/fes-1280.webp';
import marrakech640 from '@/assets/images/destinations/marrakech-640.webp';
import marrakech1280 from '@/assets/images/destinations/marrakech-1280.webp';
import nador640 from '@/assets/images/destinations/nador-640.webp';
import nador1280 from '@/assets/images/destinations/nador-1280.webp';
import rabat640 from '@/assets/images/destinations/rabat-640.webp';
import rabat1280 from '@/assets/images/destinations/rabat-1280.webp';
import tangier640 from '@/assets/images/destinations/tangier-640.webp';
import tangier1280 from '@/assets/images/destinations/tangier-1280.webp';
import tetouan640 from '@/assets/images/destinations/tetouan-640.webp';
import tetouan1280 from '@/assets/images/destinations/tetouan-1280.webp';

interface DestinationPhoto {
  image: string;
  imageSrcSet: string;
}

const photo = (small: string, large: string): DestinationPhoto => ({
  image: small,
  imageSrcSet: `${small} 640w, ${large} 1280w`,
});

/** Keys are city names without accents, lower case; the backend spells cities either way (Fès / Fes, Tanger / Tangier). */
const PHOTOS: Record<string, DestinationPhoto> = {
  casablanca: photo(casablanca640, casablanca1280),
  marrakech: photo(marrakech640, marrakech1280),
  agadir: photo(agadir640, agadir1280),
  rabat: photo(rabat640, rabat1280),
  fes: photo(fes640, fes1280),
  tanger: photo(tangier640, tangier1280),
  tangier: photo(tangier640, tangier1280),
  essaouira: photo(essaouira640, essaouira1280),
  dakhla: photo(dakhla640, dakhla1280),
  tetouan: photo(tetouan640, tetouan1280),
  nador: photo(nador640, nador1280),
};
const AIRPORT = photo(airport640, airport1280);

export const cityKey = (city: string) => city.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** «Casablanca - Aéroport Mohammed V» → the airport photo; «Fès» → the Fès photo; an unknown city → none. */
export function destinationPhoto(city: string): DestinationPhoto | undefined {
  const key = cityKey(city);
  if (/\baeroport\b|\bairport\b/.test(key)) return AIRPORT;
  return PHOTOS[key];
}
