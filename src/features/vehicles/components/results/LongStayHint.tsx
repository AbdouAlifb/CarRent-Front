import { Button, Icon } from '@/design-system';
import styles from './LongStayHint.module.css';

/** Dark hint (`.longstay`) under 7 days: the platform's long-stay discount starts at 7, then 28 days. */
export function LongStayHint({ onSevenDays }: { onSevenDays: () => void }) {
  return (
    <div className={styles.longstay}>
      <span className={styles.ic}>
        <Icon name="calendar" size={22} strokeWidth={1.9} />
      </span>
      <div className={styles.text}>
        <b>Restez 7 jours, payez moins par jour</b>
        <span>La remise longue durée s'applique automatiquement dès 7 jours, puis dès 28 jours.</span>
      </div>
      <Button variant="lime" size="sm" className={styles.btn} onClick={onSevenDays}>
        Passer à 7 jours
      </Button>
    </div>
  );
}
