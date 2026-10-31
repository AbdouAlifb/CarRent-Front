import { IconButton, Pill, useToast } from '@/design-system';
import { FavouriteButton } from '@/components/favourites/FavouriteButton';
import type { Vehicle } from '@/services/domain';
import styles from './VehicleGallery.module.css';

const SIDE_ALTS = ['Route du Haut Atlas', 'Ruelle de médina'];

/** `.gal`: the cut-out on its stage with a floor shadow, plus two side photos (desktop). */
export function VehicleGallery({ vehicle }: { vehicle: Vehicle }) {
  const toast = useToast();
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: vehicle.name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.show('Lien de la fiche copié.');
      }
    } catch {
      // Share sheet dismissed or clipboard refused: nothing to do.
    }
  };
  return (
    <div className={styles.gal}>
      <div className={styles.stage}>
        <div className={styles.lbls}>
          <Pill tone="white">ou modèle similaire</Pill>
          <span className={styles.acts}>
            <IconButton icon="share" iconSize={18} label="Partager" onClick={() => void share()} />
            <FavouriteButton id={vehicle.id} name={vehicle.name} look="icon" className={styles.fav} />
          </span>
        </div>
        <span className={styles.floor} aria-hidden="true" />
        <img className={styles.car} src={vehicle.image} alt={vehicle.name} />
      </div>
      <div className={styles.side}>
        {vehicle.gallery.slice(0, 2).map((src, i) => (
          <div key={src}>
            <img src={src} alt={SIDE_ALTS[i] ?? ''} loading="lazy" />
          </div>
        ))}
      </div>
    </div>
  );
}
