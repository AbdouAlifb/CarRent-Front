import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { Button, Logo, TextField } from '@/design-system';
import { useNewsletterSignup } from '@/services/queries';
import { paths, resultsUrl } from '../paths';
import { useVehicleSearch } from '../state/vehicleSearch';
import styles from './Footer.module.css';

/** Site footer (`.foot`), with the newsletter and the content pages (P11). */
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
          <Newsletter />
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
          <button type="button" onClick={() => navigate(paths.about)}>
            À propos
          </button>
          <button type="button" onClick={() => navigate(paths.faq)}>
            FAQ
          </button>
          <button type="button" onClick={() => navigate(paths.blog)}>
            Blog
          </button>
          <button type="button" onClick={() => navigate(paths.contact)}>
            Contact
          </button>
        </div>
      </div>
      <div className={styles.bottom}>
        <span className={styles.legal}>
          <span>© {new Date().getFullYear()} Cardnd · Agences vérifiées au Maroc</span>
          <button type="button" onClick={() => navigate(paths.terms)}>
            Conditions générales
          </button>
          <button type="button" onClick={() => navigate(paths.privacy)}>
            Confidentialité
          </button>
        </span>
        <span>Prix en MAD · Paiement sécurisé par Stripe</span>
      </div>
    </footer>
  );
}

const schema = z.object({
  email: z.string().trim().min(1, 'Saisissez votre e-mail.').email('Adresse e-mail invalide.'),
});
type Values = z.infer<typeof schema>;

/** Newsletter (API-CNT-3): French messages; an address already subscribed counts as subscribed. */
function Newsletter() {
  const signup = useNewsletterSignup();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '' } });
  const submit = handleSubmit((v) => signup.mutate(v.email, { onSuccess: () => reset() }));

  return (
    <form className={styles.news} onSubmit={(e) => void submit(e)} noValidate aria-label="Newsletter Cardnd">
      <b className={styles.newsTitle}>Offres et nouveautés par e-mail</b>
      <div className={styles.newsRow}>
        <TextField
          label="Votre e-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="vous@exemple.com"
          error={errors.email?.message}
          className={styles.newsField}
          {...register('email', { onChange: () => signup.reset() })}
        />
        <Button type="submit" size="sm" loading={signup.isPending} className={styles.newsBtn}>
          S’inscrire
        </Button>
      </div>
      <p className={styles.newsNote} role="status" aria-live="polite">
        {signup.isSuccess
          ? 'Merci ! Vous recevrez nos offres et nouveautés. Désinscription en un clic dans chaque e-mail.'
          : signup.isError
            ? signup.error.message
            : ''}
      </p>
    </form>
  );
}
