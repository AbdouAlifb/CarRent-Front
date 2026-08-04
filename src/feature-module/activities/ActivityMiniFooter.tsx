import React from 'react';
import { Link } from 'react-router-dom';
import './activities.css';

const ActivityMiniFooter: React.FC = () => (
  <footer className="act-mini-footer">
    <span className="act-mini-footer__copy">
      &copy; {new Date().getFullYear()} CARDND — Tous droits réservés.
    </span>
    <span className="act-mini-footer__sep" aria-hidden="true">·</span>
    <Link to="/pages/terms-condition" className="act-mini-footer__link">
      Conditions générales
    </Link>
  </footer>
);

export default ActivityMiniFooter;
