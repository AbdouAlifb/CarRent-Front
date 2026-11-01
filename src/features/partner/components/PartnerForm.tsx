import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type FormEvent } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { paths, withRedirect } from '@/app/paths';
import {
  Alert,
  Avatar,
  Button,
  ButtonLink,
  Icon,
  Segmented,
  SelectField,
  StepButton,
  TextField,
  useToast,
} from '@/design-system';
import type { PartnerLead, User } from '@/services/domain';
import { newEventId, track } from '@/services/analytics';
import { useSubmitPartnerLead } from '@/services/queries';
import { MAX_PHONES, PARTNER_CITIES, PARTNER_TYPES } from '../content';
import styles from './PartnerForm.module.css';

/** National number without spaces or the leading 0: «612345678». */
const nationalDigits = (v: string) => v.replace(/[\s.-]/g, '').replace(/^0/, '');
const MOROCCAN_NUMBER = /^[5-7]\d{8}$/;

const schema = z.object({
  type: z.enum(['cars', 'motos']),
  company: z.string().trim().min(1, 'Indiquez le nom commercial de l’agence.'),
  contactName: z.string().trim().min(1, 'Indiquez le nom du directeur de l’agence.'),
  email: z.string().trim().email('Saisissez une adresse e-mail valide.'),
  phones: z
    .array(z.object({ value: z.string() }))
    .min(1)
    .max(MAX_PHONES)
    .superRefine((list, ctx) =>
      list.forEach((p, i) => {
        const digits = nationalDigits(p.value);
        if (i === 0 && !digits)
          ctx.addIssue({ code: 'custom', path: [i, 'value'], message: 'Indiquez un numéro de téléphone.' });
        else if (digits && !MOROCCAN_NUMBER.test(digits))
          ctx.addIssue({
            code: 'custom',
            path: [i, 'value'],
            message: 'Numéro à 9 chiffres, par exemple 6 12 34 56 78.',
          });
      }),
    ),
  fleetSize: z
    .string()
    .trim()
    .regex(/^[1-9]\d{0,4}$/, 'Indiquez un nombre (1 ou plus).'),
  city: z.enum(PARTNER_CITIES),
  address: z.string().trim().min(1, 'Indiquez l’adresse complète.'),
});
type Values = z.infer<typeof schema>;

const DEFAULTS: Values = {
  type: 'cars',
  company: '',
  contactName: '',
  email: '',
  phones: [{ value: '' }],
  fleetSize: '',
  city: 'Marrakech',
  address: '',
};

const toLead = (v: Values): PartnerLead => ({
  type: v.type,
  company: v.company.trim(),
  city: v.city,
  contactName: v.contactName.trim(),
  email: v.email.trim(),
  phones: v.phones
    .map((p) => nationalDigits(p.value))
    .filter(Boolean)
    .map((d) => `+212${d}`),
  address: v.address.trim(),
  fleetSize: v.fleetSize.trim(),
});

/** «Parlez-nous de votre agence» (`.pt-form`): the application, sent from the signed-in account. */
/** `user` is undefined while the session loads, null when signed out. */
export function PartnerForm({ user, id }: { user: User | null | undefined; id: string }) {
  const [sent, setSent] = useState(false);
  return (
    <section id={id} className={`l-section ${styles.anchor}`} aria-labelledby={`${id}-title`}>
      <div className={styles.card}>
        <div className={styles.intro}>
          <span className="t-eyebrow">Rejoignez notre réseau</span>
          <h2 id={`${id}-title`} className="t-display t-h2">
            Parlez-nous de <span className="t-serif">votre agence.</span>
          </h2>
          <p className={`t-lead ${styles.lead}`}>
            Un chargé de partenariat examine votre dossier et vous contacte sous 2 jours ouvrés.
          </p>
          {user === undefined ? null : user ? (
            <div className={styles.account}>
              <Avatar name={user.name} size={46} />
              <div className={styles.accountText}>
                <b>{user.name}</b>
                <span className="t-small t-muted">{user.email} · demande envoyée depuis votre compte</span>
              </div>
            </div>
          ) : (
            <Alert tone="warn" icon="lock">
              Connectez-vous pour envoyer votre demande.{' '}
              <Link className={styles.link} to={withRedirect(paths.login, paths.partner)}>
                Se connecter
              </Link>
            </Alert>
          )}
        </div>
        <div className={styles.side}>
          {sent ? <Sent onClose={() => setSent(false)} /> : <Fields user={user ?? null} onSent={() => setSent(true)} />}
        </div>
      </div>
    </section>
  );
}

function Fields({ user, onSent }: { user: User | null; onSent: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const submit = useSubmitPartnerLead();
  const [photo, setPhoto] = useState<File | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: DEFAULTS });
  const phones = useFieldArray({ control, name: 'phones' });

  const onSubmit = (e: FormEvent) => {
    if (!user) {
      e.preventDefault();
      toast.show('Connectez-vous pour envoyer votre demande.');
      navigate(withRedirect(paths.login, paths.partner));
      return;
    }
    void handleSubmit((values) =>
      submit.mutate(
        { ...toLead(values), photo },
        {
          onSuccess: () => {
            // Meta Pixel Lead, with the legacy parameters (bacamepartner.tsx trackAgencyLead).
            track(
              'Lead',
              {
                lead_type: 'agency',
                source: 'become_partner_form',
                city: values.city,
                agency_name: values.company.trim(),
                manager_name: values.contactName.trim(),
              },
              newEventId(),
            );
            onSent();
          },
        },
      ),
    )(e);
  };

  return (
    <form noValidate onSubmit={onSubmit}>
      <div className={styles.fields}>
        <TextField
          className={styles.full}
          label="Nom commercial de l’agence *"
          placeholder="Nom de votre agence"
          autoComplete="organization"
          error={errors.company?.message}
          {...register('company')}
        />
        <TextField
          label="Nom du directeur de l’agence *"
          placeholder="Prénom et nom"
          autoComplete="name"
          error={errors.contactName?.message}
          {...register('contactName')}
        />
        <TextField
          label="E-mail *"
          type="email"
          placeholder="vous@agence.ma"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        {phones.fields.map((f, i) => (
          <TextField
            key={f.id}
            className={styles.full}
            label={i === 0 ? 'Téléphone (principal) *' : 'Téléphone supplémentaire'}
            prefix="+212"
            placeholder="6 12 34 56 78"
            type="tel"
            inputMode="tel"
            autoComplete={i === 0 ? 'tel-national' : 'off'}
            error={errors.phones?.[i]?.value?.message}
            suffix={
              i > 0 ? (
                <StepButton
                  direction="down"
                  size={34}
                  className={styles.remove}
                  label="Retirer ce numéro"
                  onClick={() => phones.remove(i)}
                />
              ) : undefined
            }
            {...register(`phones.${i}.value`)}
          />
        ))}
        {phones.fields.length < MAX_PHONES && (
          <div className={styles.full}>
            <button type="button" className={styles.link} onClick={() => phones.append({ value: '' })}>
              + Ajouter un numéro
            </button>
          </div>
        )}
        <TextField
          className={styles.stretch}
          label="Taille de votre flotte *"
          type="number"
          min={1}
          inputMode="numeric"
          placeholder="Nombre de véhicules"
          error={errors.fleetSize?.message}
          {...register('fleetSize')}
        />
        <div className={styles.typeBox}>
          <span className={styles.typeLabel} aria-hidden="true">
            Type d’agence *
          </span>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <Segmented
                className={styles.seg}
                label="Type d’agence"
                options={PARTNER_TYPES}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </div>
        <SelectField className={styles.full} label="Ville *" error={errors.city?.message} {...register('city')}>
          {PARTNER_CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectField>
        <TextField
          className={styles.full}
          label="Adresse complète *"
          placeholder="Entrez l’adresse"
          autoComplete="street-address"
          error={errors.address?.message}
          {...register('address')}
        />
        <label className={`${styles.full} ${styles.upload}`}>
          <Icon name="camera" size={20} strokeWidth={1.9} />
          <span>
            {photo ? photo.name : 'Photo du responsable'} <span className={styles.optional}>(facultatif)</span>
          </span>
          <input
            className="u-visually-hidden"
            type="file"
            accept="image/*"
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>
      {submit.isError && (
        <Alert tone="error" className={styles.error}>
          {submit.error.message}
        </Alert>
      )}
      <Button type="submit" block className={styles.submit} loading={submit.isPending}>
        Envoyer ma demande
        <Icon name="arrowRight" size={18} strokeWidth={2.2} />
      </Button>
    </form>
  );
}

/** Sent state (`.pt-ok`). */
function Sent({ onClose }: { onClose: () => void }) {
  return (
    <div className={styles.sent} role="status">
      <span className={styles.sentIcon}>
        <Icon name="check" size={34} strokeWidth={3} />
      </span>
      <b className={styles.sentTitle}>Merci ! Nous avons bien reçu vos informations.</b>
      <p className={styles.sentText}>
        Votre demande a été envoyée avec succès. Un chargé de partenariat examinera votre dossier et vous contactera
        sous 2 jours ouvrés.
      </p>
      <div className={styles.sentActions}>
        <Button onClick={onClose}>Fermer</Button>
        <ButtonLink variant="ghost" to={paths.home}>
          Retour à l’accueil
        </ButtonLink>
      </div>
    </div>
  );
}
