import clsx from 'clsx';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { Alert, Checkbox, NumberStepper, SelectField, TextField } from '@/design-system';
import { useT } from '@/i18n';
import type { Experience, ExperiencePack } from '@/services/domain';
import {
  detailNeeds,
  driverRange,
  needsProviderReview,
  participantLabel,
  type CheckoutValues,
} from '../checkout';
import { messages } from '../i18n';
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
  const t = useT(messages);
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
          <b className={styles.title}>{t('details.questions')}</b>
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
                  <option value="">{t('details.choose')}</option>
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
          <b className={styles.title}>{t('detail.participants')}</b>
          <p className="t-small t-muted">
            {[
              pack?.requirements?.minAge !== undefined ? t('details.minAge', { count: pack.requirements.minAge }) : '',
              pack?.requirements?.minHeightCm !== undefined
                ? t('details.minHeight', { cm: pack.requirements.minHeightCm })
                : '',
              pack?.requirements?.adultCompanion ? t('details.adultCompanion') : '',
              alloc?.instructions ?? '',
            ]
              .filter(Boolean)
              .join(' ') || t('details.default')}
          </p>
          {needs.allocation && (
            <div className={styles.drivers}>
              <span>
                <b>{t('details.drivers')}</b>
                <span className="t-small t-muted">
                  {alloc ? t('details.perVehicle', { count: alloc.peoplePerVehicle }) : ''}
                  {alloc?.driverMinAge !== undefined ? ` · ${t('details.driverMinAge', { count: alloc.driverMinAge })}` : ''}
                </span>
              </span>
              <Controller
                control={control}
                name="drivers"
                render={({ field }) => (
                  <NumberStepper
                    label={t('details.drivers')}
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
                  {needs.allocation ? ` · ${i < driverCount ? t('details.driver') : t('details.passenger')}` : ''}
                </span>
                <div className={styles.fields}>
                  {needs.ages && (
                    <TextField
                      label={t('details.age')}
                      inputMode="numeric"
                      suffix={t('details.years')}
                      error={errors.ages?.[i]?.message}
                      {...register(`ages.${i}`)}
                    />
                  )}
                  {needs.heights && (
                    <TextField
                      label={t('details.height')}
                      inputMode="numeric"
                      suffix="cm"
                      error={errors.heights?.[i]?.message}
                      {...register(`heights.${i}`)}
                    />
                  )}
                  {needs.weights && (
                    <TextField
                      label={t('details.weight')}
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
              {t.rich('details.weightReview', { kg: pack?.requirements?.approvalAboveWeightKg })}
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
                {e.waiver?.documentUrl
                  ? t.rich('details.waiverDoc', {
                      doc: (chunks) => (
                        <a href={e.waiver?.documentUrl} target="_blank" rel="noreferrer" className={styles.link}>
                          {chunks}
                        </a>
                      ),
                    })
                  : t('details.waiver')}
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
