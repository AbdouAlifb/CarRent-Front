import clsx from 'clsx';
import { useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { paths, withRedirect } from '@/app/paths';
import { useShell } from '@/app/shell/ShellContext';
import { StickyActionBar } from '@/app/shell/StickyActionBar';
import { useExperienceSearch } from '@/app/state/experienceSearch';
import { useMoney } from '@/app/state/preferences';
import { Button, EmptyState, Icon, NumberStepper, OptionCard, Pill, Skeleton, useToast } from '@/design-system';
import { formatDayShort } from '@/lib/format';
import type { Experience, ExperiencePack, ExperienceSelection } from '@/services/domain';
import {
  useExperience,
  useExperienceDays,
  useExperienceQuote,
  usePlatformConfig,
  useSession,
} from '@/services/queries';
import { DayStrip } from '../components/DayStrip';
import { PriceLines } from '@/components/pricing/PriceLines';
import {
  checkoutUrl,
  childrenAllowed,
  readSelection,
  resolveDate,
  resolveSelection,
  selectionParams,
  stripStart,
} from '../selection';
import styles from './ExperienceDetailPage.module.css';

const NO_SELECTION: ExperienceSelection = {
  experienceId: '',
  date: '',
  packId: '',
  adults: 1,
  children: 0,
  addonIds: [],
};

/** Per-unit price shown on a pack card (the totals come from the quote). */
function packUnit(
  e: Experience,
  p: ExperiencePack,
  adults: number,
  participants: number,
  money: (n: number) => string,
): string {
  if (e.pricing === 'tiered' && e.tiers?.length)
    return `${money(e.tiers[Math.min(adults, e.tiers.length) - 1] ?? p.price)} / pers.`;
  if (e.pricing === 'per_group') return `${money(p.price)} / véhicule`;
  return `${money(p.groupPrice && participants >= 3 ? p.groupPrice : p.price)} / pers.`;
}

/** Experience detail (screen 16): gallery, facts, packs, options, programme; booking card with the server quote. */
export default function ExperienceDetailPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const money = useMoney();
  const toast = useToast();
  const { filters } = useExperienceSearch();
  const { data: user } = useSession();
  const { data: config } = usePlatformConfig();
  useShell({ title: 'Expérience' });

  const experience = useExperience(id);
  const draft = useMemo(() => readSelection(params), [params]);
  const days = useExperienceDays(id, stripStart(filters.date, draft.date));
  const e = experience.data;
  const date = days.data ? resolveDate(days.data, draft.date) : null;
  const sel = e && date ? resolveSelection(e, draft, date) : null;
  const quote = useExperienceQuote(sel ?? NO_SELECTION, !!sel);

  if (experience.isPending) return <DetailSkeleton />;
  if (!e) {
    return (
      <div className={clsx('l-wrap m-page', styles.state)}>
        <EmptyState
          icon="alert"
          title="Cette expérience n’est plus disponible"
          actions={
            <>
              <Button size="sm" onClick={() => void experience.refetch()}>
                Réessayer
              </Button>
              <Button size="sm" variant="ghost" onClick={() => navigate(paths.experiences)}>
                Voir les expériences
              </Button>
            </>
          }
        >
          {experience.error?.message ?? 'Réessayez dans un instant.'}
        </EmptyState>
      </div>
    );
  }

  const change = (patch: Partial<ExperienceSelection>) => {
    if (!sel) return;
    setParams(selectionParams({ ...sel, ...patch }), { replace: true, preventScrollReset: true });
  };
  const book = () => {
    if (!sel) return;
    const target = checkoutUrl(sel);
    if (user === null) {
      toast.show('Un compte est nécessaire pour réserver une expérience.');
      navigate(withRedirect(paths.login, target));
      return;
    }
    navigate(target);
  };

  const q = quote.data;
  const unitPrice = q?.lines.find((l) => l.kind === 'base' && l.unitPrice !== undefined)?.unitPrice;
  const kidsLine = q?.lines.filter((l) => l.kind === 'base' && l.unitPrice !== undefined)[1];
  const adults = sel?.adults ?? 1;
  const children = sel?.children ?? 0;
  const participants = q?.participants ?? adults + children;
  const perGroup = e.pricing === 'per_group';
  const unit = perGroup ? '/ véhicule' : '/ pers.';
  const paymentMode = q?.paymentMode ?? config?.paymentMode ?? 'full';
  const payNote =
    paymentMode === 'full'
      ? 'Paiement intégral en ligne · bon envoyé par e-mail'
      : 'Acompte en ligne, solde le jour J · bon envoyé par e-mail';
  const adultSub = perGroup
    ? `Prix fixe par véhicule · max. ${e.maxGroup}`
    : unitPrice !== undefined
      ? `${money(unitPrice)} / pers.${e.pricing === 'tiered' ? ` à ${adults}` : ''}`
      : null;
  const gallery = [e.image, ...e.gallery].slice(0, 3);

  return (
    <div className="l-wrap m-page">
      <nav className={styles.crumb} aria-label="Fil d’Ariane">
        <Link to={paths.experiences}>Expériences</Link>
        <span aria-hidden="true">/</span>
        <span>{e.category}</span>
      </nav>

      <div className={styles.ed}>
        <div className={styles.top}>
          <div className={styles.gal}>
            <div className={styles.galMain}>
              <img src={gallery[0]} alt={e.imageAlt} />
            </div>
            <div className={styles.galSide}>
              {gallery.slice(1).map((src) => (
                <div key={src}>
                  <img src={src} alt="" loading="lazy" />
                </div>
              ))}
            </div>
          </div>
          <div className={styles.vt}>
            <div className={styles.pills}>
              <Pill tone="sand">{e.category}</Pill>
              <Pill tone="saffron">{e.cancellation}</Pill>
            </div>
            <h1 className="t-display">{e.title}</h1>
            <p className="t-muted">{e.place}</p>
            <div className={styles.meta}>
              <span>
                <Icon name="clock" size={16} strokeWidth={2} />
                {e.duration}
              </span>
              <span>
                <Icon name="users" size={16} strokeWidth={2} />
                {e.groupLabel}
              </span>
              {e.difficulty && (
                <span>
                  <Icon name="bolt" size={16} strokeWidth={2} />
                  {e.difficulty}
                </span>
              )}
              {e.startTime && (
                <span>
                  <Icon name="clock" size={16} strokeWidth={2} />
                  Départ {e.startTime}
                </span>
              )}
              <span>
                <Icon name="balloon" size={16} strokeWidth={2} />
                {e.mode}
              </span>
              {e.languages.length > 0 && (
                <span>
                  <Icon name="globe" size={16} strokeWidth={2} />
                  {e.languages.join(' · ')}
                </span>
              )}
            </div>
          </div>
        </div>

        <aside className={styles.side}>
          <div className={styles.ebk}>
            <div>
              <span className="t-small t-muted">À partir de</span>
              <div>
                <b className={clsx('t-display', styles.from)}>{money(e.fromPrice)}</b>{' '}
                <span className="t-muted">{unit}</span>
              </div>
            </div>

            <div>
              <span className="t-label">Date</span>
              <DayStrip days={days.data} selected={date} onSelect={(d) => change({ date: d })} />
              {days.data && !date && (
                <p className={clsx('t-small', styles.noDay)}>
                  Complet sur ces dates : choisissez une autre date dans la recherche.
                </p>
              )}
            </div>

            <div>
              <span className={clsx('t-label', styles.flush)}>Participants</span>
              <div className={styles.ppl}>
                <div>
                  <b>{perGroup ? 'Passagers' : 'Adultes'}</b>
                  {adultSub ? (
                    <span className="t-small t-muted">{adultSub}</span>
                  ) : (
                    <Skeleton className={styles.subSk} width={120} height={15} radius={6} />
                  )}
                </div>
                <NumberStepper
                  label={perGroup ? 'Passagers' : 'Adultes'}
                  value={adults}
                  min={1}
                  max={Math.max(1, e.maxGroup - children)}
                  onChange={(v) => change({ adults: v })}
                />
              </div>
              {childrenAllowed(e) && (
                <div className={styles.ppl}>
                  <div>
                    <b>Enfants</b>
                    <span className="t-small t-muted">
                      {e.childPrice === 0 ? 'Gratuit' : `${money(kidsLine?.unitPrice ?? e.childPrice ?? 0)} / enfant`}
                    </span>
                  </div>
                  <NumberStepper
                    label="Enfants"
                    value={children}
                    min={0}
                    max={Math.max(0, e.maxGroup - adults)}
                    onChange={(v) => change({ children: v })}
                  />
                </div>
              )}
            </div>

            <PriceLines lines={q?.lines} total={q?.total} stale={quote.isPlaceholderData} unitOrder="quantity-first" />

            <Button variant="saffron" block className={styles.book} disabled={!sel} onClick={book}>
              {q ? `Réserver · ${money(q.total)}` : 'Réserver'}
            </Button>
            <p className={clsx('t-small t-muted', styles.payNote)}>{payNote}</p>
          </div>
        </aside>

        <div className={styles.rest}>
          <section className={styles.esec}>
            <h2 className="t-display">Choisissez votre formule</h2>
            <div className={styles.packs} role="radiogroup" aria-label="Formule">
              {e.packs.map((p) => (
                <OptionCard key={p.id} selected={sel?.packId === p.id} onClick={() => change({ packId: p.id })}>
                  <span className={styles.packText}>
                    <b className={styles.packName}>{p.label}</b>
                    {p.popular && e.packs.length > 1 && (
                      <Pill tone="saffron" className={styles.popular}>
                        Le plus populaire
                      </Pill>
                    )}
                  </span>
                  <b className={clsx('t-display', styles.packPrice)}>{packUnit(e, p, adults, participants, money)}</b>
                </OptionCard>
              ))}
            </div>
          </section>

          {e.addons.length > 0 && (
            <section className={styles.esec}>
              <h2 className="t-display">Options</h2>
              <div className={styles.adds}>
                {e.addons.map((a) => {
                  const on = !!sel?.addonIds.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      className={clsx(styles.add, on && styles.addOn)}
                      aria-pressed={on}
                      onClick={() =>
                        change({
                          addonIds: on
                            ? (sel?.addonIds ?? []).filter((x) => x !== a.id)
                            : [...(sel?.addonIds ?? []), a.id],
                        })
                      }
                    >
                      {a.label} <b>+{money(a.price)}</b>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section className={styles.esec}>
            <h2 className="t-display">Au programme</h2>
            <p className={styles.program}>{e.description}</p>
          </section>

          <section className={styles.esec} aria-label="Informations pratiques">
            <div className={styles.ie}>
              <div>
                <b>Inclus</b>
                {e.included}
              </div>
              <div>
                <b>Non inclus</b>
                {e.excluded}
              </div>
              <div>
                <b>À prévoir</b>
                {e.bring}
              </div>
              <div>
                <b>Point de rencontre</b>
                {e.meetingPoint}
              </div>
            </div>
          </section>

          <section className={styles.esec}>
            <h2 className="t-display">Avis</h2>
            <EmptyState icon="star" title="Pas encore d’avis" compact className={styles.reviews}>
              Les voyageurs notent l’expérience après sa date.
            </EmptyState>
          </section>
        </div>
      </div>

      <StickyActionBar
        amount={q ? money(q.total) : <Skeleton width={110} height={22} radius={6} />}
        caption={sel ? `${participants} pers. · ${formatDayShort(sel.date)}` : 'Choisissez une date'}
        action={
          <Button variant="saffron" disabled={!sel} onClick={book}>
            Réserver
          </Button>
        }
      />
    </div>
  );
}

/** Loading layout: same grid and heights as the page. */
function DetailSkeleton() {
  return (
    <div className="l-wrap m-page" aria-busy="true" aria-label="Chargement de l’expérience">
      <div className={styles.crumb}>
        <Skeleton width={220} height={16} radius={6} />
      </div>
      <div className={styles.ed}>
        <div className={styles.top}>
          <div className={styles.gal}>
            <Skeleton className={styles.galMain} height="100%" radius={30} />
            <div className={styles.galSide}>
              <Skeleton height="100%" radius={24} />
              <Skeleton height="100%" radius={24} />
            </div>
          </div>
          <div className={styles.vt}>
            <Skeleton width={260} height={24} radius={999} />
            <Skeleton width="80%" height={52} radius={10} />
            <Skeleton width={200} height={20} radius={6} />
            <Skeleton width="70%" height={40} radius={999} />
          </div>
        </div>
        <aside className={styles.side}>
          <div className={styles.ebk}>
            <Skeleton width={160} height={50} radius={8} />
            <Skeleton height={100} radius={16} />
            <Skeleton height={150} radius={16} />
            <Skeleton height={52} radius={999} />
          </div>
        </aside>
      </div>
    </div>
  );
}
