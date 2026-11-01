import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_RATES, formatMoney } from '@/lib/format';
import type { Currency, Language } from '@/services/domain';
import { usePlatformConfig } from '@/services/queries';
import { readStored, writeStored } from '@/services/storage';

interface Preferences {
  language: Language;
  currency: Currency;
  setLanguage: (l: Language) => void;
  setCurrency: (c: Currency) => void;
  /** Formats an amount stored in MAD in the chosen currency. */
  money: (amountMad: number) => string;
}

const Ctx = createContext<Preferences | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  // Arabic is not offered (Decision 20): a stored «ar» falls back to French.
  const [language, setLanguageState] = useState<Language>(() => {
    const stored = readStored<Language>('lang', 'fr');
    return stored === 'ar' ? 'fr' : stored;
  });
  const [currency, setCurrencyState] = useState<Currency>(() => readStored<Currency>('currency', 'MAD'));
  const { data: config } = usePlatformConfig();
  const rates = config?.rates ?? DEFAULT_RATES;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((l: Language) => {
    setLanguageState(l);
    writeStored('lang', l);
  }, []);
  const setCurrency = useCallback((c: Currency) => {
    setCurrencyState(c);
    writeStored('currency', c);
  }, []);
  const money = useCallback((n: number) => formatMoney(n, currency, rates), [currency, rates]);

  const value = useMemo(
    () => ({ language, currency, setLanguage, setCurrency, money }),
    [language, currency, setLanguage, setCurrency, money],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePreferences(): Preferences {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePreferences must be used inside <PreferencesProvider>');
  return ctx;
}

/** Shortcut: `const money = useMoney(); money(1196)` → «1 196 MAD». */
// eslint-disable-next-line react-refresh/only-export-components
export const useMoney = () => usePreferences().money;
