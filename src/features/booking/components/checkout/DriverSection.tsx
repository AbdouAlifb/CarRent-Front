import clsx from 'clsx';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { Alert, Avatar, Checkbox, Segmented, SelectField, TextField } from '@/design-system';
import type { User } from '@/services/domain';
import { CheckoutSection } from '../CheckoutSection';
import { LICENCE_OPTIONS, type CheckoutValues } from './checkoutForm';
import { COUNTRIES, dialOf } from './phone';
import styles from './DriverSection.module.css';

interface Props {
  form: UseFormReturn<CheckoutValues>;
  user: User | null;
  /** Signed-in user chose «Modifier»: show the full form. */
  editing: boolean;
  onEdit: () => void;
}

/** «2 Conducteur principal»: the account summary or the driver form, licence seniority and terms. */
export function DriverSection({ form, user, editing, onEdit }: Props) {
  const {
    register,
    control,
    setValue,
    formState: { errors, isSubmitted },
  } = form;
  const [licence, terms, country] = useWatch({ control, name: ['licenceYears', 'terms', 'country'] });
  const dial = dialOf(country);

  return (
    <CheckoutSection n={2} title="Conducteur principal">
      {user && !editing ? (
        <div className={styles.drv}>
          <Avatar name={user.name} size={46} />
          <div className={styles.drvText}>
            <b>{user.name}</b>
            <span className="t-small t-muted">{[user.email, user.phone, country].filter(Boolean).join(' · ')}</span>
          </div>
          <button type="button" className={styles.link} onClick={onEdit}>
            Modifier
          </button>
        </div>
      ) : (
        <>
          <div className={styles.g2}>
            <TextField
              label="Prénom"
              placeholder="Votre prénom"
              autoComplete="given-name"
              error={errors.firstName?.message}
              {...register('firstName')}
            />
            <TextField
              label="Nom"
              placeholder="Votre nom"
              autoComplete="family-name"
              error={errors.lastName?.message}
              {...register('lastName')}
            />
            {/* Country of the driver (default Maroc, CK-01d) and its dial code + local digits (CK-01b). */}
            <div className={styles.phone}>
              <SelectField label="Pays" error={errors.country?.message} {...register('country')}>
                {COUNTRIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.dial ? `${c.name} (${c.dial})` : c.name}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="Téléphone"
                prefix={dial}
                placeholder={dial === '+212' ? '6 12 34 56 78' : dial ? 'Numéro' : '+44 7700 900123'}
                inputMode="tel"
                autoComplete={dial ? 'tel-national' : 'tel'}
                error={errors.phone?.message}
                {...register('phone')}
              />
            </div>
            <TextField
              label="E-mail"
              type="email"
              placeholder="vous@exemple.com"
              autoComplete="email"
              error={errors.email?.message}
              {...register('email')}
            />
          </div>
          <p className={clsx('t-small t-muted', styles.hint)}>Votre bon de réservation est envoyé à cette adresse.</p>
        </>
      )}

      <div className={styles.licence}>
        <h3 className={styles.h3}>Ancienneté du permis de conduire</h3>
        <Segmented
          className={styles.seg}
          label="Ancienneté du permis de conduire"
          options={LICENCE_OPTIONS}
          value={licence}
          onChange={(v) => setValue('licenceYears', v, { shouldValidate: isSubmitted })}
        />
        {licence === 'lt2' && (
          <Alert tone="error" className={styles.block}>
            <b>Réservation impossible.</b> Votre permis doit avoir au moins 2 ans pour réserver.
          </Alert>
        )}
      </div>

      <Checkbox
        className={styles.terms}
        checked={terms}
        onChange={(c) => setValue('terms', c, { shouldValidate: isSubmitted })}
      >
        J'ai lu et j'accepte les{' '}
        <Link to={paths.terms} target="_blank" className={styles.doc}>
          Conditions générales
        </Link>{' '}
        pour la location de véhicule et la{' '}
        <Link to={paths.privacy} target="_blank" className={styles.doc}>
          Politique de confidentialité
        </Link>
        .
      </Checkbox>
      {errors.terms && <p className={styles.err}>{errors.terms.message}</p>}
    </CheckoutSection>
  );
}
