import { IconButton, Pill, useToast } from '@/design-system';
import { FavouriteButton } from '@/components/favourites/FavouriteButton';
import { useT } from '@/i18n';
import type { Vehicle } from '@/services/domain';
import { messages } from '../../i18n';
import styles from './VehicleGallery.module.css';

const SIDE_ALTS = ['gallery.alt1', 'gallery.alt2'] as const;

/** `.gal`: the cut-out on its stage with a floor shadow, plus two side photos (desktop). */
export function VehicleGallery({ vehicle }: { vehicle: Vehicle }) {
  const toast = useToast();
  const t = useT(messages);
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: vehicle.name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.show(t('gallery.copied'));
      }
    } catch {
      // Share sheet dismissed or clipboard refused: nothing to do.
    }
  };
  return (
    <div className={styles.gal}>
      <div className={styles.stage}>
        <div className={styles.lbls}>
          <Pill tone="white">{t('gallery.similar')}</Pill>
          <span className={styles.acts}>
            <IconButton icon="share" iconSize={18} label={t('gallery.share')} onClick={() => void share()} />
            <FavouriteButton id={vehicle.id} name={vehicle.name} look="icon" className={styles.fav} />
          </span>
        </div>
        <span className={styles.floor} aria-hidden="true" />
        {/* The page's LCP image: preloaded from the head of a prerendered page (React's hint, Decision 118). */}
        <img className={styles.car} src={vehicle.image} alt={vehicle.name} fetchPriority="high" />
      </div>
      <div className={styles.side}>
        {vehicle.gallery.slice(0, 2).map((src, i) => (
          <div key={src}>
            <img src={src} alt={SIDE_ALTS[i] ? t(SIDE_ALTS[i]) : ''} loading="lazy" width={400} height={300} />
          </div>
        ))}
      </div>
    </div>
  );
}
