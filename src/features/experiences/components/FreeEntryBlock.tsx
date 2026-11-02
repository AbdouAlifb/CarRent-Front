import clsx from 'clsx';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button, Checkbox, NumberStepper, TextAreaField } from '@/design-system';
import { useT } from '@/i18n';
import type { ExperiencePack } from '@/services/domain';
import { messages } from '../i18n';
import type { Party } from '../selection';
import type { FreeEntry } from '../useFreeEntry';
import styles from './FreeEntryBlock.module.css';

interface Props {
  pack: ExperiencePack;
  party: Party;
  free: FreeEntry;
  signedIn: boolean;
  /** Sign-in link that comes back to this checkout. */
  signInHref: string;
}

/**
 * Free entry on request (AC-04): tick, say how many participants are free and which proof was sent to the
 * provider, send; the request waits for the provider (payment blocked meanwhile), then approved (the quote
 * shows the free places) or refused (ask again).
 */
export function FreeEntryBlock({ pack, party, free, signedIn, signInHref }: Props) {
  const t = useT(messages);
  const [counts, setCounts] = useState<Party>({ adults: 0, children: Math.min(1, party.children), infants: 0 });
  const [proof, setProof] = useState('');
  const [touched, setTouched] = useState(false);
  const fit = (c: Party): Party => ({
    adults: Math.min(c.adults, party.adults),
    children: Math.min(c.children, party.children),
    infants: Math.min(c.infants, party.infants),
  });
  const f = fit(counts);
  const any = f.adults + f.children + f.infants > 0;
  const proofError = touched && !proof.trim() ? t('free.proofRequired') : undefined;
  const r = free.request;

  const send = () => {
    setTouched(true);
    if (!any || !proof.trim() || proof.length > 500) return;
    free.send(f, proof.trim());
  };

  return (
    <div className={styles.free}>
      <Checkbox checked={free.requested} onChange={free.setWanted}>
        <b>{t('free.title')}</b> {pack.eligibility?.instructions ? `· ${pack.eligibility.instructions}` : ''}
      </Checkbox>

      {free.requested && !r && (
        <div className={styles.form}>
          {!signedIn ? (
            <p className="t-small">
              {t.rich('free.signIn', {
                link: (chunks) => (
                  <Link to={signInHref} className={styles.link}>
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          ) : (
            <>
              <p className="t-small t-muted">{t('free.intro')}</p>
              {(['adults', 'children', 'infants'] as const)
                .filter((k) => party[k] > 0)
                .map((k) => (
                  <div key={k} className={styles.row}>
                    <span>{t(`free.${k}`)}</span>
                    <NumberStepper
                      label={t(`free.${k}`)}
                      value={f[k]}
                      min={0}
                      max={party[k]}
                      onChange={(v) => setCounts({ ...f, [k]: v })}
                    />
                  </div>
                ))}
              {touched && !any && (
                <p className={styles.err} role="alert">
                  {t('free.none')}
                </p>
              )}
              <TextAreaField
                label={t('free.proof')}
                rows={2}
                maxLength={500}
                value={proof}
                onChange={(ev) => setProof(ev.target.value)}
                error={proofError}
              />
              {free.error && <Alert tone="error">{free.error}</Alert>}
              <Button type="button" size="sm" loading={free.sending} onClick={send}>
                {t('free.send')}
              </Button>
            </>
          )}
        </div>
      )}

      {free.requested && free.loading && !r && <p className="t-small t-muted">{t('free.reading')}</p>}

      {free.requested && r && (
        <div className={styles.status}>
          {r.status === 'pending' && (
            <Alert tone="warn">{t.rich('free.pending', { b: (chunks) => <b>{chunks}</b> })}</Alert>
          )}
          {r.status === 'approved' && !r.used && (
            <Alert tone="ok">{t.rich('free.approved', { b: (chunks) => <b>{chunks}</b> })}</Alert>
          )}
          {r.status === 'approved' && r.used && <Alert tone="warn">{t('free.used')}</Alert>}
          {r.status === 'rejected' && (
            <Alert tone="error">
              {t.rich('free.rejected', { note: r.note ?? t('free.rejectedDefault'), b: (chunks) => <b>{chunks}</b> })}
            </Alert>
          )}
          <div className={clsx(styles.actions)}>
            {r.status === 'pending' && (
              <Button type="button" variant="ghost" size="sm" loading={free.loading} onClick={free.refresh}>
                {t('free.refresh')}
              </Button>
            )}
            {(r.status === 'rejected' || r.used) && (
              <Button type="button" variant="ghost" size="sm" onClick={free.restart}>
                {t('free.restart')}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
