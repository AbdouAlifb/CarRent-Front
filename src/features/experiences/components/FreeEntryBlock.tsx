import clsx from 'clsx';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button, Checkbox, NumberStepper, TextAreaField } from '@/design-system';
import type { ExperiencePack } from '@/services/domain';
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
  const proofError = touched && !proof.trim() ? 'Indiquez la référence du justificatif.' : undefined;
  const r = free.request;

  const send = () => {
    setTouched(true);
    if (!any || !proof.trim() || proof.length > 500) return;
    free.send(f, proof.trim());
  };

  return (
    <div className={styles.free}>
      <Checkbox checked={free.requested} onChange={free.setWanted}>
        <b>Demander la gratuité</b> {pack.eligibility?.instructions ? `· ${pack.eligibility.instructions}` : ''}
      </Checkbox>

      {free.requested && !r && (
        <div className={styles.form}>
          {!signedIn ? (
            <p className="t-small">
              <Link to={signInHref} className={styles.link}>
                Connectez-vous
              </Link>{' '}
              pour envoyer votre demande au prestataire.
            </p>
          ) : (
            <>
              <p className="t-small t-muted">
                Combien de participants entrent gratuitement ? Le prestataire vérifie le justificatif avant le paiement.
              </p>
              {(['adults', 'children', 'infants'] as const)
                .filter((k) => party[k] > 0)
                .map((k) => (
                  <div key={k} className={styles.row}>
                    <span>{k === 'adults' ? 'Adultes gratuits' : k === 'children' ? 'Enfants gratuits' : 'Bébés gratuits'}</span>
                    <NumberStepper
                      label={k === 'adults' ? 'Adultes gratuits' : k === 'children' ? 'Enfants gratuits' : 'Bébés gratuits'}
                      value={f[k]}
                      min={0}
                      max={party[k]}
                      onChange={(v) => setCounts({ ...f, [k]: v })}
                    />
                  </div>
                ))}
              {touched && !any && (
                <p className={styles.err} role="alert">
                  Indiquez au moins un participant gratuit.
                </p>
              )}
              <TextAreaField
                label="Référence du justificatif transmis au prestataire *"
                rows={2}
                maxLength={500}
                value={proof}
                onChange={(ev) => setProof(ev.target.value)}
                error={proofError}
              />
              {free.error && <Alert tone="error">{free.error}</Alert>}
              <Button type="button" size="sm" loading={free.sending} onClick={send}>
                Envoyer la demande
              </Button>
            </>
          )}
        </div>
      )}

      {free.requested && free.loading && !r && <p className="t-small t-muted">Lecture de votre demande…</p>}

      {free.requested && r && (
        <div className={styles.status}>
          {r.status === 'pending' && (
            <Alert tone="warn">
              <b>Demande envoyée, en attente du prestataire.</b> Le paiement s’ouvre dès qu’il l’accepte.
            </Alert>
          )}
          {r.status === 'approved' && !r.used && (
            <Alert tone="ok">
              <b>Gratuité accordée.</b> Le prix ci-contre en tient compte.
            </Alert>
          )}
          {r.status === 'approved' && r.used && (
            <Alert tone="warn">Cette gratuité a déjà servi pour une réservation : faites une nouvelle demande.</Alert>
          )}
          {r.status === 'rejected' && (
            <Alert tone="error">
              <b>Demande refusée.</b> {r.note ?? 'Le justificatif n’a pas été accepté.'}
            </Alert>
          )}
          <div className={clsx(styles.actions)}>
            {r.status === 'pending' && (
              <Button type="button" variant="ghost" size="sm" loading={free.loading} onClick={free.refresh}>
                Actualiser
              </Button>
            )}
            {(r.status === 'rejected' || r.used) && (
              <Button type="button" variant="ghost" size="sm" onClick={free.restart}>
                Nouvelle demande
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
