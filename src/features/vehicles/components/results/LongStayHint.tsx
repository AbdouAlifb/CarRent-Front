import { Button, Icon } from '@/design-system';
import { useT } from '@/i18n';
import { messages } from '../../i18n';
import styles from './LongStayHint.module.css';

/** Dark hint (`.longstay`) under 7 days: the platform's long-stay discount starts at 7, then 28 days. */
export function LongStayHint({ onSevenDays }: { onSevenDays: () => void }) {
  const t = useT(messages);
  return (
    <div className={styles.longstay}>
      <span className={styles.ic}>
        <Icon name="calendar" size={22} strokeWidth={1.9} />
      </span>
      <div className={styles.text}>
        <b>{t('longStay.title')}</b>
        <span>{t('longStay.text')}</span>
      </div>
      <Button variant="lime" size="sm" className={styles.btn} onClick={onSevenDays}>
        {t('longStay.cta')}
      </Button>
    </div>
  );
}
