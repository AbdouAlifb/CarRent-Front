import clsx from 'clsx';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { Alert, Avatar, Checkbox, Segmented, SelectField, TextField } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { User } from '@/services/domain';
import { messages } from '../../i18n';
import { CheckoutSection } from '../CheckoutSection';
import { LICENCE_OPTIONS, type CheckoutValues } from './checkoutForm';
import { COUNTRIES, COUNTRY_LABELS, dialOf } from './phone';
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
  const t = useT(messages);
  const tc = useT(ns.common);
  /** The displayed name of a country value (a stored value the list does not know is shown as is). */
  const countryName = (name: string) => {
    const key = COUNTRY_LABELS[name];
    return key ? t(key) : name;
  };
  const licenceOptions = LICENCE_OPTIONS.map((o) => ({ value: o.value, label: t(o.label) }));

  return (
    <CheckoutSection n={2} title={t('driver.title')}>
      {user && !editing ? (
        <div className={styles.drv}>
          <Avatar name={user.name} size={46} />
          <div className={styles.drvText}>
            <b>{user.name}</b>
            <span className="t-small t-muted">
              {[user.email, user.phone, country && countryName(country)].filter(Boolean).join(' · ')}
            </span>
          </div>
          <button type="button" className={styles.link} onClick={onEdit}>
            {tc('edit')}
          </button>
        </div>
      ) : (
        <>
          <div className={styles.g2}>
            <TextField
              label={t('driver.firstName')}
              placeholder={t('driver.firstNamePlaceholder')}
              autoComplete="given-name"
              error={errors.firstName?.message}
              {...register('firstName')}
            />
            <TextField
              label={t('driver.lastName')}
              placeholder={t('driver.lastNamePlaceholder')}
              autoComplete="family-name"
              error={errors.lastName?.message}
              {...register('lastName')}
            />
            {/* Country of the driver (default Maroc, CK-01d) and its dial code + local digits (CK-01b). */}
            <div className={styles.phone}>
              <SelectField label={t('driver.country')} error={errors.country?.message} {...register('country')}>
                {COUNTRIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.dial
                      ? t('driver.countryOption', { name: countryName(c.name), dial: c.dial })
                      : countryName(c.name)}
                  </option>
                ))}
              </SelectField>
              <TextField
                label={t('driver.phone')}
                prefix={dial}
                placeholder={
                  dial === '+212' ? '6 12 34 56 78' : dial ? t('driver.phonePlaceholder') : '+44 7700 900123'
                }
                inputMode="tel"
                autoComplete={dial ? 'tel-national' : 'tel'}
                error={errors.phone?.message}
                {...register('phone')}
              />
            </div>
            <TextField
              label={t('driver.email')}
              type="email"
              placeholder={t('driver.emailPlaceholder')}
              autoComplete="email"
              error={errors.email?.message}
              {...register('email')}
            />
          </div>
          <p className={clsx('t-small t-muted', styles.hint)}>{t('driver.hint')}</p>
        </>
      )}

      <div className={styles.licence}>
        <h3 className={styles.h3}>{t('licence.title')}</h3>
        <Segmented
          className={styles.seg}
          label={t('licence.title')}
          options={licenceOptions}
          value={licence}
          onChange={(v) => setValue('licenceYears', v, { shouldValidate: isSubmitted })}
        />
        {licence === 'lt2' && (
          <Alert tone="error" className={styles.block}>
            {t.rich('licence.blocked', { b: (c) => <b>{c}</b> })}
          </Alert>
        )}
      </div>

      <Checkbox
        className={styles.terms}
        checked={terms}
        onChange={(c) => setValue('terms', c, { shouldValidate: isSubmitted })}
      >
        {t.rich('terms', {
          terms: (c) => (
            <Link to={paths.terms} target="_blank" className={styles.doc}>
              {c}
            </Link>
          ),
          privacy: (c) => (
            <Link to={paths.privacy} target="_blank" className={styles.doc}>
              {c}
            </Link>
          ),
        })}
      </Checkbox>
      {errors.terms && <p className={styles.err}>{errors.terms.message}</p>}
    </CheckoutSection>
  );
}
