import React from 'react';
import { useCurrency } from '../../core/context/CurrencyContext';
import { CurrencyCode } from '../../core/utils/currencyFormat';

const CURRENCY_LABELS: Record<CurrencyCode, string> = {
  MAD: 'Dirham marocain (MAD)',
  EUR: 'Euro (EUR)',
  USD: 'Dollar américain (USD)',
};

const CurrencyToggle: React.FC = () => {
  const { currency, setCurrency } = useCurrency();

  return (
    <li
      className="dropdown d-none d-lg-block"
      style={{ position: 'relative', marginRight: 12, zIndex: 300 }}
    >
      <button
        type="button"
        className="dropdown-toggle"
        data-bs-toggle="dropdown"
        aria-expanded="false"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: 44,
          padding: '0 12px',
          borderRadius: '9999px',
          backgroundColor: '#F2F2F2',
          border: 'none',
          cursor: 'pointer',
          fontSize: 13,
          fontWeight: 600,
          color: '#000',
          gap: 4,
        }}
      >
        {currency}
      </button>

      <ul
        className="dropdown-menu dropdown-menu-end mt-2 shadow-sm"
        style={{ minWidth: 200, zIndex: 2000 }}
      >
        {(Object.keys(CURRENCY_LABELS) as CurrencyCode[]).map((c) => (
          <li key={c}>
            <button
              className="dropdown-item"
              onClick={() => setCurrency(c)}
              style={{ fontWeight: currency === c ? 700 : 400 }}
            >
              {CURRENCY_LABELS[c]}
            </button>
          </li>
        ))}
      </ul>
    </li>
  );
};

export default CurrencyToggle;
