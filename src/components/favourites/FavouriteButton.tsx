import clsx from 'clsx';
import { Icon } from '@/design-system';
import { ns, useT } from '@/i18n';
import { useFavouriteToggle } from './useFavouriteToggle';
import styles from './FavouriteButton.module.css';

interface Props {
  id: string;
  /** Used in the accessible name: «Ajouter Renault Clio aux favoris». */
  name: string;
  /** `card`: floating white disc on a card (`.fav`); `icon`: 44 px icon button (`.ib.fav-ib`). */
  look?: 'card' | 'icon';
  className?: string;
}

/** Heart toggle with the pop animation. */
export function FavouriteButton({ id, name, look = 'card', className }: Props) {
  const t = useT(ns.components);
  const { on, flip } = useFavouriteToggle(id);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? t('favourite.remove', { name }) : t('favourite.add', { name })}
      className={clsx(look === 'card' ? styles.fav : styles.ib, on && styles.on, className)}
      onClick={flip}
    >
      <Icon name="heart" size={19} strokeWidth={look === 'card' ? 2 : 1.9} />
    </button>
  );
}
