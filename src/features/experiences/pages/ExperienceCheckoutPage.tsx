import clsx from 'clsx';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { paths, withRedirect } from '@/app/paths';
import { StickyActionBar } from '@/app/shell/StickyActionBar';
import { useMoney, usePreferences } from '@/app/state/preferences';
import {
  Alert,
  Avatar,
  Button,
  ButtonLink,
  Checkbox,
  EmptyState,
  Icon,
  Pill,
  Skeleton,
  useToast,
} from '@/design-system';
import { formatDayShort } from '@/lib/format';
import type { Experience, ExperienceSelection, PaymentMode } from '@/services/domain';
import {
  useCreateExperienceBooking,
  useExperience,
  useExperienceDays,
  useExperienceQuote,
  useSession,
} from '@/services/queries';
import { PriceLines } from '@/components/pricing/PriceLines';
import { childrenAllowed, detailUrl, readSelection, resolveSelection } from '../selection';
import styles from './ExperienceCheckoutPage.module.css';

const NO_SELECTION: ExperienceSelection = {
  experienceId: '',
  date: '',
  packId: '',
  adults: 1,
  children: 0,
  addonIds: [],
};

const PAYMENT_COPY: Record<PaymentMode, { title: string; text: string }> = {
  full: {
    title: 'Vous payez la totalité en ligne',
    text: 'Le montant est débité à la réservation et votre bon est envoyé aussitôt par e-mail. Rien à régler sur place.',
  },
  commission_only: {
    title: 'Une partie en ligne, le solde le jour J',
    text: 'Vous réglez en ligne la part de réservation ; le solde est payé au prestataire le jour de l’expérience.',
  },
};

function participantsLabel(e: Experience, sel: ExperienceSelection): string {
  if (e.pricing === 'per_group') return `${sel.adults} ${sel.adults > 1 ? 'passagers' : 'passager'}`;
  const a = `${sel.adults} ${sel.adults > 1 ? 'adultes' : 'adulte'}`;
  return childrenAllowed(e) && sel.children > 0
    ? `${a} · ${sel.children} ${sel.children > 1 ? 'enfants' : 'enfant'}`
    : a;
}

/** Experience checkout: recap from the URL selection, contact, payment-mode copy, Stripe placeholder, pay. */
export default function ExperienceCheckoutPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const money = useMoney();
  const { currency } = usePreferences();
  const toast = useToast();
  const { data: user } = useSession();
  const experience = useExperience(id);
  const draft = useMemo(() => readSelection(params), [params]);
  const days = useExperienceDays(id, draft.date ?? '');
  const e = experience.data;
  const sel = e && draft.date ? resolveSelection(e, draft, draft.date) : null;
  const quote = useExperienceQuote(sel ?? NO_SELECTION, !!sel);
  const create = useCreateExperienceBooking();
  const [terms, setTerms] = useState(false);
  const [termsError, setTermsError] = useState(false);
  // A booking whose card payment must still be taken (Stripe Elements mounts in the next step).
  const [awaitingPayment, setAwaitingPayment] = useState(false);

  if (experience.isPending) return <CheckoutSkeleton />;
  if (!e || !sel) {
    return (
      <div className={clsx('l-wrap m-page', styles.state)}>
        <EmptyState
          icon="alert"
          title={e ? 'Sélection incomplète' : 'Cette expérience n’est plus disponible'}
          actions={
            <ButtonLink size="sm" to={e ? paths.experience(e.id) : paths.experiences}>
              {e ? 'Choisir une date' : 'Voir les expériences'}
            </ButtonLink>
          }
        >
          {e
            ? 'Choisissez une date et vos participants sur la fiche de l’expérience.'
            : (experience.error?.message ?? 'Réessayez dans un instant.')}
        </EmptyState>
      </div>
    );
  }

  const q = quote.data;
  const here = location.pathname + location.search;
  const day = days.data?.find((d) => d.date === sel.date);
  const dayFull = !!days.data && !day?.available;
  const payment = PAYMENT_COPY[q?.paymentMode ?? 'full'];
  const participants = q?.participants ?? sel.adults + sel.children;
  const pack = e.packs.find((p) => p.id === sel.packId);
  const addons = e.addons.filter((a) => sel.addonIds.includes(a.id));
  const canPay = !!q && !dayFull && !create.isPending;

  const pay = () => {
    if (!user) {
      navigate(withRedirect(paths.login, here));
      return;
    }
    if (!terms) {
      setTermsError(true);
      return;
    }
    create.mutate(sel, {
      onSuccess: (booking) => {
        if (booking.payment?.clientSecret && !booking.payment.zeroFee) {
          setAwaitingPayment(true);
          return;
        }
        toast.show('Réservation confirmée');
        navigate(paths.experienceBooked(booking.id));
      },
    });
  };
  const payLabel = q ? `Payer ${money(q.total)}` : 'Payer';

  return (
    <div className="l-wrap m-page">
      <div className={styles.steps} aria-label="Étapes de la réservation">
        <span className={clsx(styles.k, styles.done)}>
          <i>
            <Icon name="check" size={12} strokeWidth={3} />
          </i>
          Expérience
        </span>
        <span className={styles.bar} />
        <span className={clsx(styles.k, styles.now)} aria-current="step">
          <i>2</i>Réservation &amp; paiement
        </span>
        <span className={styles.bar} />
        <span className={styles.k}>
          <i>3</i>Confirmation
        </span>
      </div>
      <div className={styles.head}>
        <h1 className="t-display">
          Plus que quelques <span className="t-serif">détails.</span>
        </h1>
        <p className="t-lead">Paiement sécurisé en ligne, bon envoyé par e-mail dès la réservation.</p>
      </div>

      <div className={styles.co}>
        <div className={styles.main}>
          <section className={styles.cs} aria-labelledby="co-exp">
            <div className={styles.csH}>
              <span className={styles.n}>1</span>
              <h2 id="co-exp" className="t-display">
                Votre expérience
              </h2>
            </div>
            <div className={styles.recap}>
              <dl className={styles.recapGrid}>
                <div>
                  <dt className="t-mono">DATE</dt>
                  <dd>
                    {formatDayShort(sel.date)}
                    {e.startTime ? ` · ${e.startTime}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="t-mono">FORMULE</dt>
                  <dd>{pack?.label}</dd>
                </div>
                <div>
                  <dt className="t-mono">PARTICIPANTS</dt>
                  <dd>{participantsLabel(e, sel)}</dd>
                </div>
                <div>
                  <dt className="t-mono">OPTIONS</dt>
                  <dd>{addons.length ? addons.map((a) => a.label).join(', ') : 'Aucune'}</dd>
                </div>
              </dl>
              <Link className={styles.link} to={detailUrl(sel)}>
                Modifier
              </Link>
            </div>
            {dayFull && (
              <Alert tone="error" className={styles.mt}>
                <b>Ce jour est complet.</b> Choisissez une autre date sur la fiche de l’expérience.
              </Alert>
            )}
          </section>

          <section className={styles.cs} aria-labelledby="co-contact">
            <div className={styles.csH}>
              <span className={styles.n}>2</span>
              <h2 id="co-contact" className="t-display">
                Vos coordonnées
              </h2>
            </div>
            {user ? (
              <>
                <div className={styles.drv}>
                  <Avatar name={user.name} size={46} />
                  <div className={styles.drvText}>
                    <b>{user.name}</b>
                    <span className="t-small t-muted">
                      {user.email}
                      {user.phone ? ` · ${user.phone}` : ''}
                    </span>
                  </div>
                  <Link className={styles.link} to={paths.profile}>
                    Modifier
                  </Link>
                </div>
                <p className={clsx('t-small t-muted', styles.note)}>
                  Votre bon de réservation est envoyé à cette adresse.
                </p>
              </>
            ) : (
              <div className={styles.guest}>
                <div>
                  <b>Un compte est nécessaire</b>
                  <span>
                    Connectez-vous ou créez un compte : votre bon et vos échanges avec le prestataire y sont rattachés.
                  </span>
                </div>
                <div className={styles.guestActions}>
                  <ButtonLink variant="lime" size="sm" to={withRedirect(paths.login, here)}>
                    Se connecter
                  </ButtonLink>
                  <ButtonLink size="sm" className={styles.guestAlt} to={withRedirect(paths.register, here)}>
                    Créer un compte
                  </ButtonLink>
                </div>
              </div>
            )}
            <div className={styles.terms}>
              <Checkbox
                checked={terms}
                onChange={(v) => {
                  setTerms(v);
                  if (v) setTermsError(false);
                }}
              >
                J’ai lu et j’accepte les{' '}
                <Link to={paths.terms} className={styles.strong}>
                  Conditions générales
                </Link>{' '}
                et la{' '}
                <Link to={paths.privacy} className={styles.strong}>
                  Politique de confidentialité
                </Link>
                .
              </Checkbox>
              {termsError && (
                <p className={styles.error} role="alert">
                  Acceptez les conditions générales pour continuer.
                </p>
              )}
            </div>
          </section>

          <section className={styles.cs} aria-labelledby="co-pay">
            <div className={styles.csH}>
              <span className={styles.n}>3</span>
              <h2 id="co-pay" className="t-display">
                Paiement
              </h2>
            </div>
            <div className={styles.paymode}>
              <div className={styles.paymodeHead}>
                <div>
                  <b>{payment.title}</b>
                  <span className="t-small t-muted">{payment.text}</span>
                </div>
                <Pill tone="sand">Défini par Cardnd</Pill>
              </div>
              {q?.paymentMode !== 'commission_only' && (
                <div className={styles.today}>
                  <span>Aujourd’hui, en ligne</span>
                  {q ? <b className="t-display">{money(q.total)}</b> : <Skeleton width={110} height={22} radius={6} />}
                </div>
              )}
            </div>

            <div className={styles.card}>
              <div className={styles.cardHead}>
                <h3>Carte bancaire</h3>
                <span className={styles.brands}>
                  <Pill tone="ink">VISA</Pill>
                  <Pill tone="ink">Mastercard</Pill>
                </span>
              </div>
              <div className={styles.stripe} role="note">
                <Icon name="creditCard" size={22} strokeWidth={1.9} />
                <span>
                  <b>Formulaire Stripe sécurisé</b>
                  Emplacement réservé : le formulaire de carte Stripe Elements s’affiche ici (phase 4).
                </span>
              </div>
              <p className={clsx('t-small t-muted', styles.note)}>
                Paiement traité par Stripe. Vos coordonnées bancaires ne transitent jamais par Cardnd.
              </p>
            </div>

            {currency !== 'MAD' && (
              <Alert tone="warn" icon="globe" className={styles.mt}>
                Montants en {currency} indicatifs : le débit est effectué en MAD, au taux fixé au moment du paiement.
              </Alert>
            )}
            {awaitingPayment && (
              <Alert tone="warn" className={styles.mt}>
                Réservation enregistrée, en attente de paiement : retrouvez-la dans Mes voyages.
              </Alert>
            )}
            {create.error && (
              <Alert tone="error" className={styles.mt}>
                {create.error.message}
              </Alert>
            )}
            <Button
              variant="saffron"
              block
              className={styles.payGo}
              loading={create.isPending}
              disabled={!canPay}
              onClick={pay}
            >
              <Icon name="lock" size={18} strokeWidth={2} />
              {payLabel}
            </Button>
          </section>
        </div>

        <aside className={styles.sum} aria-label="Récapitulatif">
          <div className={styles.cs}>
            <div className={styles.sumExp}>
              <span className={styles.thumb}>
                <img src={e.image} alt="" />
              </span>
              <div className={styles.sumText}>
                <b className="t-display">{e.title}</b>
                <span className="t-small t-muted">
                  {e.place} · {e.duration}
                </span>
              </div>
            </div>
            <PriceLines lines={q?.lines} total={q?.total} stale={quote.isPlaceholderData} unitOrder="quantity-first" />
            <div className={styles.policy}>
              <Icon name="calendar" size={18} strokeWidth={1.9} />
              <span>
                Si vos plans changent : <b>{e.cancellation}</b>
              </span>
            </div>
          </div>
        </aside>
      </div>

      <StickyActionBar
        amount={q ? money(q.total) : <Skeleton width={110} height={22} radius={6} />}
        caption={`${participants} pers. · ${formatDayShort(sel.date)}`}
        action={
          <Button variant="saffron" loading={create.isPending} disabled={!canPay} onClick={pay}>
            Payer
          </Button>
        }
      />
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="l-wrap m-page" aria-busy="true" aria-label="Chargement">
      <div className={styles.head}>
        <Skeleton width="60%" height={56} radius={10} />
      </div>
      <div className={styles.co}>
        <div className={styles.main}>
          <Skeleton height={220} radius={30} />
          <Skeleton height={260} radius={30} />
        </div>
        <aside className={styles.sum}>
          <Skeleton height={300} radius={30} />
        </aside>
      </div>
    </div>
  );
}
