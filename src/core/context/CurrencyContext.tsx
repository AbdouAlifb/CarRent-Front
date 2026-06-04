import React, { createContext, useState, useContext, useCallback, ReactNode } from 'react';
import { CurrencyCode, formatPrice } from '../utils/currencyFormat';

const STORAGE_KEY = 'selectedCurrency';

interface CurrencyContextType {
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  fmtPrice: (madAmount: number) => string;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export const CurrencyProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as CurrencyCode | null;
    return saved && ['MAD', 'EUR', 'USD'].includes(saved) ? saved : 'MAD';
  });

  const setCurrency = useCallback((c: CurrencyCode) => {
    localStorage.setItem(STORAGE_KEY, c);
    setCurrencyState(c);
  }, []);

  const fmtPrice = useCallback(
    (madAmount: number) => formatPrice(madAmount, currency),
    [currency]
  );

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, fmtPrice }}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = (): CurrencyContextType => {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error('useCurrency must be used within a CurrencyProvider');
  return ctx;
};
