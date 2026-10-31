import { useNavigate } from 'react-router';
import { Logo } from '@/design-system';
import { paths, resultsUrl } from '../paths';
import { useVehicleSearch } from '../state/vehicleSearch';
import styles from './Footer.module.css';

/** Site footer (`.foot`). */
export function Footer() {
  const navigate = useNavigate();
  const { search } = useVehicleSearch();
  return (
    <footer className={`l-wrap ${styles.foot}`}>
      <div className={styles.grid}>
        <div className={styles.brand}>
          <Logo size={36} wordSize={22} />
          <p className="t-small t-muted">
            Location de voitures, de motos et expériences auprès d'agences vérifiées au Maroc.
          </p>
        </div>
        <div>
          <h4>Louer</h4>
          <button type="button" onClick={() => navigate(resultsUrl({ ...search, kind: 'car' }))}>
            Voitures
          </button>
          <button type="button" onClick={() => navigate(resultsUrl({ ...search, kind: 'moto' }))}>
            Motos
          </button>
          <button type="button" onClick={() => navigate(paths.experiences)}>
            Expériences
          </button>
        </div>
        <div>
          <h4>Votre compte</h4>
          <button type="button" onClick={() => navigate(paths.trips)}>
            Mes réservations
          </button>
          <button type="button" onClick={() => navigate(paths.favourites)}>
            Favoris
          </button>
          <button type="button" onClick={() => navigate(paths.messages)}>
            Messages
          </button>
        </div>
        <div>
          <h4>Cardnd</h4>
          <button type="button" onClick={() => navigate(paths.partner)}>
            Devenir partenaire
          </button>
          <button type="button" onClick={() => navigate(paths.contact)}>
            Assistance
          </button>
          <button type="button" onClick={() => navigate(paths.terms)}>
            Conditions générales
          </button>
        </div>
      </div>
      <div className={styles.bottom}>
        <span>© {new Date().getFullYear()} Cardnd · Agences vérifiées au Maroc</span>
        <span>Prix en MAD · Paiement sécurisé par Stripe</span>
      </div>
    </footer>
  );
}
