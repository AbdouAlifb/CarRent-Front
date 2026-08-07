import React from 'react';
import { useCurrency } from '../../core/context/CurrencyContext';
import { CurrencyCode } from '../../core/utils/currencyFormat';
import NavDropdown from './NavDropdown';

const CURRENCY_LABELS: Record<CurrencyCode, string> = {
  MAD: 'Dirham marocain (MAD)',
  EUR: 'Euro (EUR)',
  USD: 'Dollar américain (USD)',
};

const CurrencyToggle: React.FC = () => {
  const { currency, setCurrency } = useCurrency();

  return (
    <NavDropdown
      label="Devise"
      className="d-none d-lg-block"
      style={{ marginRight: 12, zIndex: 300 }}
      toggleClassName="navdd-toggle--pill"
      toggle={currency}
      menuStyle={{ minWidth: 200 }}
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
    </NavDropdown>
  );
};

export default CurrencyToggle;
