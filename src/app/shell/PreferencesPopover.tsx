import clsx from 'clsx';
import { Popover, PopoverGroup } from '@/design-system';
import type { Currency, Language } from '@/services/domain';
import { useOverlays } from '../state/overlays';
import { usePreferences } from '../state/preferences';
import styles from './PreferencesPopover.module.css';

// Arabic is hidden until the site is translated (Decision 20); English stays (P12 translations).
const LANGS: [Language, string, string][] = [
  ['fr', 'Français', 'FR'],
  ['en', 'English', 'EN'],
];
const CURRENCIES: [Currency, string][] = [
  ['MAD', 'Dirham'],
  ['EUR', 'Euro'],
  ['USD', 'Dollar US'],
];

/** Language and currency picker. */
export function PreferencesPopover() {
  const overlays = useOverlays();
  const { language, currency, setLanguage, setCurrency } = usePreferences();
  return (
    <Popover open={overlays.current === 'preferences'} onClose={overlays.close} label="Langue et devise">
      <PopoverGroup>Langue</PopoverGroup>
      <div className={styles.opts} role="radiogroup" aria-label="Langue">
        {LANGS.map(([code, label, sub]) => (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={language === code}
            className={clsx(language === code && styles.on)}
            onClick={() => setLanguage(code)}
          >
            {label}
            <small>{sub}</small>
          </button>
        ))}
      </div>
      <PopoverGroup>Devise</PopoverGroup>
      <div className={styles.opts} role="radiogroup" aria-label="Devise">
        {CURRENCIES.map(([code, sub]) => (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={currency === code}
            className={clsx(currency === code && styles.on)}
            onClick={() => setCurrency(code)}
          >
            {code}
            <small>{sub}</small>
          </button>
        ))}
      </div>
      <p className={clsx('t-small t-muted', styles.note)}>
        Les prix sont établis en MAD. En EUR ou USD, le montant est indicatif et le taux est fixé au moment du paiement.
      </p>
    </Popover>
  );
}
