import React, {
  createContext,
  useState,
  useContext,
  useCallback,
  useEffect,
  ReactNode,
} from 'react';
import axios from 'axios';
import BASE_URL from '../../config';
import { CurrencyCode, formatPrice } from '../utils/currencyFormat';

const STORAGE_KEY = 'selectedCurrency';

/**
 * MAD→EUR/USD effective rates served by GET /api/currency/rates.
 * The Cardnd FX margin is baked in by the backend (effective = live × (1 + margin)),
 * so what we display with these rates is exactly what Stripe charges.
 * null until the fetch resolves; screens fall back to MAD display meanwhile.
 */
export interface CurrencyRates {
  EUR: number | null;
  USD: number | null;
}

/** Coerce any stored/unknown string to a valid CurrencyCode, defaulting to MAD. */
export function coerceCurrency(value: string | null | undefined): CurrencyCode {
  if (value === 'EUR' || value === 'USD' || value === 'MAD') return value;
  return 'MAD';
}

/**
 * The currency actually used for display AND for the online charge.
 * Falls back to MAD when the selected currency cannot be priced (rates not
 * loaded, fetch failed, or the specific rate invalid). Mirrors the mobile
 * app's resolveEffectiveCurrency — does NOT modify the stored preference.
 */
export function resolveEffectiveCurrency(
  currency: CurrencyCode,
  rates: CurrencyRates | null,
  loading: boolean
): CurrencyCode {
  if (currency === 'MAD') return 'MAD';
  // During loading keep the selection — don't flash MAD.
  if (loading) return currency;
  const rate = rates?.[currency as 'EUR' | 'USD'];
  if (rate == null || !Number.isFinite(rate) || rate <= 0) return 'MAD';
  return currency;
}

interface CurrencyContextType {
  currency: CurrencyCode;
  /** Derived: what display + checkout actually use (MAD fallback when rates are down). */
  effectiveCurrency: CurrencyCode;
  rates: CurrencyRates | null;
  ratesLoading: boolean;
  setCurrency: (c: CurrencyCode) => void;
  fmtPrice: (madAmount: number) => string;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export const CurrencyProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currency, setCurrencyState] = useState<CurrencyCode>(() =>
    coerceCurrency(localStorage.getItem(STORAGE_KEY))
  );
  const [rates, setRates] = useState<CurrencyRates | null>(null);
  const [ratesLoading, setRatesLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    axios
      .get(`${BASE_URL}/api/currency/rates`)
      .then((res) => {
        if (!mounted) return;
        setRates({
          EUR: res.data?.rates?.EUR ?? null,
          USD: res.data?.rates?.USD ?? null,
        });
      })
      .catch((err) => {
        // Rates unavailable → the app falls back to MAD display; not fatal.
        console.warn('[CurrencyContext] could not load rates:', err?.message);
      })
      .finally(() => {
        if (mounted) setRatesLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const setCurrency = useCallback((c: CurrencyCode) => {
    const safe = coerceCurrency(c);
    localStorage.setItem(STORAGE_KEY, safe);
    setCurrencyState(safe);
  }, []);

  const effectiveCurrency = resolveEffectiveCurrency(currency, rates, ratesLoading);

  const fmtPrice = useCallback(
    (madAmount: number) =>
      formatPrice(
        madAmount,
        effectiveCurrency,
        effectiveCurrency === 'MAD' ? 1 : rates?.[effectiveCurrency as 'EUR' | 'USD']
      ),
    [effectiveCurrency, rates]
  );

  return (
    <CurrencyContext.Provider
      value={{ currency, effectiveCurrency, rates, ratesLoading, setCurrency, fmtPrice }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = (): CurrencyContextType => {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error('useCurrency must be used within a CurrencyProvider');
  return ctx;
};
