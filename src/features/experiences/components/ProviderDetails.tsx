import clsx from 'clsx';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { Alert, Checkbox, NumberStepper, SelectField, TextField } from '@/design-system';
import type { Experience, ExperiencePack } from '@/services/domain';
import {
  detailNeeds,
  driverRange,
  needsProviderReview,
  participantLabel,
  type CheckoutValues,
} from '../checkout';
import type { Party } from '../selection';
import styles from './ProviderDetails.module.css';

interface Props {
  experience: Experience;
  pack: ExperiencePack | undefined;
  party: Party;
  form: UseFormReturn<CheckoutValues>;
}

/**
 * What the provider asks at booking (AC-01b): the option's questions, the participants' ages / heights /
 * weights where its requirements or a self-drive allocation need them, and the activity's waiver.
 */
export function ProviderDetails({ experience: e, pack, party, form }: Props) {
  const { register, control, formState } = form;
  const errors = formState.errors;
  const needs = detailNeeds(pack, party);
  const drivers = driverRange(pack, needs.headcount);
  const [weights, driverCount] = useWatch({ control, name: ['weights', 'drivers'] });
  const questions = pack?.questions ?? [];
  const people = needs.ages || needs.heights || needs.weights;
  if (!questions.length && !people && !e.waiver?.required) return null;
  const alloc = pack?.vehicleAllocation;

  return (
    <div className={styles.details}>
      {questions.length > 0 && (
        <div className={styles.block}>
          <b className={styles.title}>Questions du prestataire</b>
          <div className={styles.grid}>
            {questions.map((q) =>
              q.type === 'select' ? (
                <SelectField
                  key={q.key}
                  label={`${q.label}${q.required ? ' *' : ''}`}
                  defaultValue=""
                  error={errors.answers?.[q.key]?.message}
                  {...register(`answers.${q.key}`)}
                >
                  <option value="">Choisir…</option>
                  {q.choices.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </SelectField>
              ) : (
                <TextField
                  key={q.key}
                  label={`${q.label}${q.required ? ' *' : ''}`}
                  type={q.type === 'time' ? 'time' : 'text'}
                  maxLength={1000}
                  error={errors.answers?.[q.key]?.message}
                  {...register(`answers.${q.key}`)}
                />
              ),
            )}
          </div>
        </div>
      )}

      {people && (
        <div className={styles.block}>
          <b className={styles.title}>Participants</b>
          <p className="t-small t-muted">
            {[
              pack?.requirements?.minAge !== undefined ? `Âge minimum ${pack.requirements.minAge} ans.` : '',
              pack?.requirements?.minHeightCm !== undefined ? `Taille minimum ${pack.requirements.minHeightCm} cm.` : '',
              pack?.requirements?.adultCompanion ? 'Un adulte de 18 ans ou plus accompagne le groupe.' : '',
              alloc?.instructions ?? '',
            ]
              .filter(Boolean)
              .join(' ') || 'Le prestataire a besoin de ces informations pour préparer votre venue.'}
          </p>
          {needs.allocation && (
            <div className={styles.drivers}>
              <span>
                <b>Conducteurs</b>
                <span className="t-small t-muted">
                  {alloc ? `${alloc.peoplePerVehicle} pers. par véhicule` : ''}
                  {alloc?.driverMinAge !== undefined ? ` · ${alloc.driverMinAge} ans minimum` : ''}
                </span>
              </span>
              <Controller
                control={control}
                name="drivers"
                render={({ field }) => (
                  <NumberStepper
                    label="Conducteurs"
                    value={field.value}
                    min={drivers.min}
                    max={drivers.max}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
          )}
          <div className={styles.people}>
            {Array.from({ length: needs.headcount }, (_, i) => (
              <div key={i} className={styles.person}>
                <span className={clsx('t-small', styles.who)}>
                  {participantLabel(i, party)}
                  {needs.allocation ? (i < driverCount ? ' · conducteur' : ' · passager') : ''}
                </span>
                <div className={styles.fields}>
                  {needs.ages && (
                    <TextField
                      label="Âge *"
                      inputMode="numeric"
                      suffix="ans"
                      error={errors.ages?.[i]?.message}
                      {...register(`ages.${i}`)}
                    />
                  )}
                  {needs.heights && (
                    <TextField
                      label="Taille *"
                      inputMode="numeric"
                      suffix="cm"
                      error={errors.heights?.[i]?.message}
                      {...register(`heights.${i}`)}
                    />
                  )}
                  {needs.weights && (
                    <TextField
                      label="Poids *"
                      inputMode="decimal"
                      suffix="kg"
                      error={errors.weights?.[i]?.message}
                      {...register(`weights.${i}`)}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
          {needs.weights && needsProviderReview(pack, weights) && (
            <Alert tone="warn">
              Au-delà de {pack?.requirements?.approvalAboveWeightKg} kg, le prestataire confirme lui-même la
              participation avant le débit.
            </Alert>
          )}
        </div>
      )}

      {e.waiver?.required && (
        <div className={styles.block}>
          <Controller
            control={control}
            name="waiver"
            render={({ field }) => (
              <Checkbox checked={field.value} onChange={field.onChange}>
                J’accepte la décharge de responsabilité du prestataire
                {e.waiver?.documentUrl ? (
                  <>
                    {' '}
                    (
                    <a href={e.waiver.documentUrl} target="_blank" rel="noreferrer" className={styles.link}>
                      lire le document
                    </a>
                    )
                  </>
                ) : null}
                .
              </Checkbox>
            )}
          />
          {e.waiver.text && <p className="t-small t-muted">{e.waiver.text}</p>}
          {errors.waiver && (
            <p className={styles.err} role="alert">
              {errors.waiver.message}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
