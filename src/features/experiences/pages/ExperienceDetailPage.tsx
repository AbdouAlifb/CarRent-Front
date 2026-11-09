import clsx from 'clsx';
import { useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { paths, withRedirect } from '@/app/paths';
import { useShell } from '@/app/shell/ShellContext';
import { StickyActionBar } from '@/app/shell/StickyActionBar';
import { useExperienceSearch } from '@/app/state/experienceSearch';
import { useFormat } from '@/app/state/preferences';
import { FavouriteButton } from '@/components/favourites/FavouriteButton';
import { PriceLines } from '@/components/pricing/PriceLines';
import { Seo } from '@/components/seo/Seo';
import { ExperienceCard } from '@/components/cards/ExperienceCard';
import {
  Button,
  ButtonLink,
  EmptyState,
  Icon,
  NumberStepper,
  OptionCard,
  Pill,
  Skeleton,
  Stars,
  useToast,
} from '@/design-system';
import { ns, useT } from '@/i18n';
import type { Experience, ExperiencePack, ExperienceSelection } from '@/services/domain';
import {
  useCrossSellExperiences,
  useExperience,
  useExperienceQuote,
  useExperienceSlots,
  usePlatformConfig,
  useSession,
} from '@/services/queries';
import { DayStrip } from '../components/DayStrip';
import { TimeChips } from '../components/TimeChips';
import { messages } from '../i18n';
import {
  boundsLabel,
  checkoutUrl,
  childrenAllowed,
  clampParty,
  daysFromSlots,
  defaultPack,
  readSelection,
  resolveDate,
  resolveSelection,
  resolveTime,
  selectionParams,
  stepperLimits,
  STRIP_DAYS,
  stripEnd,
  stripStart,
  switchPack,
} from '../selection';
import { detailSeo } from '../seo';
import styles from './ExperienceDetailPage.module.css';

const NO_SELECTION: ExperienceSelection = {
  experienceId: '',
  date: '',
  packId: '',
  adults: 1,
  children: 0,
  addonIds: [],
};

/**
 * Per-unit price shown on a pack card (the totals come from the quote); `units` are «/ pers.», «/ véhicule» and
 * «/ groupe». The option's price is the server's (AC-02): null → no price. Tiers are the default option's.
 */
function packUnit(
  e: Experience,
  p: ExperiencePack,
  adults: number,
  participants: number,
  money: (n: number) => string,
  units: { person: string; vehicle: string; group: string },
): string | null {
  const tiersOf = !e.defaultPackId || p.id === e.defaultPackId;
  const tier = e.pricing === 'tiered' && e.tiers?.length && tiersOf ? e.tiers[Math.min(adults, e.tiers.length) - 1] : undefined;
  if (tier !== undefined) return `${money(tier)} ${units.person}`;
  if (p.price === null) return null;
  if (e.pricing === 'per_group') return `${money(p.price)} ${units.vehicle}`;
  if (p.basis === 'per_group') return `${money(p.price)} ${units.group}`;
  return `${money(p.groupPrice && participants >= 3 ? p.groupPrice : p.price)} ${units.person}`;
}

/**
 * Experience detail (screen 16): gallery, facts, options with their bounds, programme; booking card with the
 * server's departures (date strip, start time), participants within the option's bounds, add-ons and the
 * server quote. `/activities/details/:id` moves to the canonical public URL (one GET, P6/P10).
 */
export default function ExperienceDetailPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const t = useT(messages);
  const tc = useT(ns.common);
  const tl = useT(ns.labels);
  const tk = useT(ns.components);
  const te = useT(ns.errors);
  const f = useFormat();
  const money = f.money;
  const toast = useToast();
  const { filters } = useExperienceSearch();
  const { data: user } = useSession();

  const experience = useExperience(id);
  const e = experience.data;
  const draft = useMemo(() => readSelection(params), [params]);
  const pack = e ? (e.packs.find((p) => p.id === draft.packId) ?? defaultPack(e)) : undefined;
  const party = e ? clampParty(e, pack, { adults: draft.adults ?? undefined, children: draft.children ?? undefined, infants: draft.infants ?? undefined }) : null;
  const from = stripStart(filters.date, draft.date);
  const slots = useExperienceSlots(e?.id ?? '', from, stripEnd(from), !!e);
  const days =
    slots.data && pack && party
      ? daysFromSlots(slots.data, from, STRIP_DAYS, pack.id, party.adults + party.children)
      : undefined;
  const date = days ? resolveDate(days, draft.date) : null;
  const day = days?.find((d) => d.date === date);
  const time = resolveTime(day, draft.time);
  const sel = e && date ? resolveSelection(e, draft, date, time) : null;
  const quote = useExperienceQuote(sel ?? NO_SELECTION, !!sel);

  const actions = useMemo(() => (e ? <FavouriteButton id={e.id} name={e.title} look="icon" /> : undefined), [e]);
  useShell({ title: t('detail.shellTitle'), actions });

  // Canonical public URL (old `/activities/details/:id` links): replace, keep the selection.
  const canonical = e?.path;
  useEffect(() => {
    if (canonical && location.pathname !== canonical)
      navigate(`${canonical}${location.search}`, { replace: true, preventScrollReset: true });
  }, [canonical, location.pathname, location.search, navigate]);

  if (experience.isPending) return <DetailSkeleton />;
  if (!e) {
    return (
      <div className={clsx('l-wrap m-page', styles.state)}>
        <Seo title={t('seo.notFound')} noindex />
        <EmptyState
          icon="alert"
          title={t('gone.title')}
          actions={
            <>
              <Button size="sm" onClick={() => void experience.refetch()}>
                {tc('retry')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => navigate(paths.experiences)}>
                {t('seeExperiences')}
              </Button>
            </>
          }
        >
          {experience.error?.message ?? t('gone.text')}
        </EmptyState>
      </div>
    );
  }

  const change = (patch: Partial<ExperienceSelection>) => {
    if (!sel) return;
    setParams(selectionParams({ ...sel, ...patch }), { replace: true, preventScrollReset: true });
  };
  const choosePack = (packId: string) => {
    if (!sel || packId === sel.packId) return;
    const next = e.packs.find((p) => p.id === packId);
    // Switching option resets its add-ons and re-fits the party to the new bounds (AC-05).
    const fitted = clampParty(e, next, sel);
    setParams(selectionParams({ ...switchPack(sel, packId), ...fitted }), { replace: true, preventScrollReset: true });
  };

  const q = quote.data;
  const quoteError = quote.isError && !quote.isFetching ? quote.error.message : null;
  const bookable = !!sel && !!q && !quoteError && q.blockedBy !== 'cutoff';
  const book = () => {
    if (!sel || !bookable) return;
    const target = checkoutUrl(sel);
    if (user === null) {
      toast.show(te('experienceBooking.account'));
      navigate(withRedirect(paths.login, target));
      return;
    }
    navigate(target);
  };

  const seo = detailSeo(e);
  const unitPrice = q?.lines.find((l) => l.kind === 'base' && l.unitPrice !== undefined)?.unitPrice;
  const kidsLine = q?.lines.filter((l) => l.kind === 'base' && l.unitPrice !== undefined)[1];
  const adults = sel?.adults ?? party?.adults ?? 1;
  const children = sel?.children ?? 0;
  const infants = sel?.infants ?? 0;
  const limits = stepperLimits(e, pack, { adults, children, infants });
  const participants = q?.participants ?? adults + children;
  const perGroup = e.pricing === 'per_group';
  const units = { person: tk('experience.perPerson'), vehicle: tk('experience.perVehicle'), group: t('detail.perGroup') };
  const unit = e.priceUnit === 'vehicle' ? units.vehicle : units.person;
  const adultSub = perGroup
    ? t('detail.fixedPerVehicle', { max: limits.adults.max + children })
    : unitPrice !== undefined
      ? e.pricing === 'tiered'
        ? t('detail.perPersonAt', { price: money(unitPrice), count: adults })
        : t('detail.perPerson', { price: money(unitPrice) })
      : null;
  const gallery = [e.image, ...e.gallery].slice(0, 3);
  const addons = e.addons.filter((a) => !pack?.addonIds || pack.addonIds.includes(a.id));
  const fullNote = days && !date;

  return (
    <div className="l-wrap m-page">
      <Seo title={seo.title} description={seo.description} path={seo.path} image={seo.image} jsonLd={seo.jsonLd} />
      <nav className={styles.crumb} aria-label={t('detail.crumb')}>
        <Link to={paths.experiences}>{tc('experiences')}</Link>
        <span aria-hidden="true">/</span>
        <span>{e.category}</span>
      </nav>

      <div className={styles.ed}>
        <div className={styles.top}>
          <div className={styles.gal}>
            <div className={styles.galMain}>
              {/* The page's LCP image: preloaded from the head of a prerendered page (Decision 118). */}
              <img src={gallery[0]} alt={e.imageAlt} fetchPriority="high" />
              <FavouriteButton id={e.id} name={e.title} className={styles.fav} />
            </div>
            <div className={styles.galSide}>
              {gallery.slice(1).map((src, i) => (
                <div key={src}>
                  <img
                    src={src}
                    alt={t('detail.photoAlt', { title: e.title, n: i + 2 })}
                    loading="lazy"
                    width={400}
                    height={300}
                  />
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
                  {t.rich('detail.departure', { time: e.startTime })}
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
            {e.fromPrice !== null && (
              <div>
                <span className="t-small t-muted">{t('detail.from')}</span>
                <div>
                  <b className={clsx('t-display', styles.from)}>{money(e.fromPrice)}</b>{' '}
                  <span className="t-muted">{unit}</span>
                </div>
              </div>
            )}

            <div>
              <span className="t-label">{t('detail.date')}</span>
              <DayStrip
                days={days}
                selected={date}
                onSelect={(d) => change({ date: d, time: undefined })}
              />
              {slots.isError && !days && (
                <p className={clsx('t-small', styles.noDay)}>
                  {t('detail.slotsError')}{' '}
                  <button type="button" className={styles.retry} onClick={() => void slots.refetch()}>
                    {tc('retry')}
                  </button>
                </p>
              )}
              {fullNote && (
                <p className={clsx('t-small', styles.noDay)}>
                  {t('detail.full')}
                </p>
              )}
              <TimeChips times={day?.times ?? []} selected={time} onSelect={(t) => change({ time: t })} />
            </div>

            <div>
              <span className={clsx('t-label', styles.flush)}>{t('detail.participants')}</span>
              <div className={styles.ppl}>
                <div>
                  <b>{perGroup ? t('detail.passengers') : tl('participants.adult')}</b>
                  {adultSub ? (
                    <span className="t-small t-muted">{adultSub}</span>
                  ) : (
                    <Skeleton className={styles.subSk} width={120} height={15} radius={6} />
                  )}
                </div>
                <NumberStepper
                  label={perGroup ? t('detail.passengers') : tl('participants.adult')}
                  value={adults}
                  min={limits.adults.min}
                  max={limits.adults.max}
                  onChange={(v) => change({ adults: v })}
                />
              </div>
              {childrenAllowed(e) && (
                <div className={styles.ppl}>
                  <div>
                    <b>{tl('participants.child')}</b>
                    <span className="t-small t-muted">
                      {e.childPrice === 0
                        ? t('detail.childFree')
                        : t('detail.perChild', { price: money(kidsLine?.unitPrice ?? e.childPrice ?? 0) })}
                    </span>
                  </div>
                  <NumberStepper
                    label={tl('participants.child')}
                    value={children}
                    min={limits.children.min}
                    max={limits.children.max}
                    onChange={(v) => change({ children: v })}
                  />
                </div>
              )}
              {pack?.infants && (
                <div className={styles.ppl}>
                  <div>
                    <b>{tl('participants.infant')}</b>
                    <span className="t-small t-muted">{t('detail.infantsHint')}</span>
                  </div>
                  <NumberStepper
                    label={tl('participants.infant')}
                    value={infants}
                    min={0}
                    max={limits.infants.max}
                    onChange={(v) => change({ infants: v })}
                  />
                </div>
              )}
            </div>

            <PriceLines lines={q?.lines} total={q?.total} stale={quote.isPlaceholderData} unitOrder="quantity-first" />
            {quoteError && (
              <p className={clsx('t-small', styles.noDay)} role="alert">
                {quoteError}
              </p>
            )}
            {q?.blockedBy === 'cutoff' && (
              <p className={clsx('t-small', styles.noDay)} role="alert">
                {t('blocker.cutoff')}
              </p>
            )}

            <Button variant="saffron" block className={styles.book} disabled={!bookable} onClick={book}>
              {q && bookable ? t('detail.bookTotal', { total: money(q.total) }) : t('detail.book')}
            </Button>
            <p className={clsx('t-small t-muted', styles.payNote)}>{t('detail.payNote')}</p>
          </div>
        </aside>

        <div className={styles.rest}>
          <section className={styles.esec}>
            <h2 className="t-display">{t('detail.packs')}</h2>
            <div className={styles.packs} role="radiogroup" aria-label={t('detail.packsLabel')}>
              {e.packs.map((p) => {
                const bounds = boundsLabel(e, p);
                const price = packUnit(e, p, adults, participants, money, units);
                return (
                  <OptionCard key={p.id} selected={sel?.packId === p.id} onClick={() => choosePack(p.id)}>
                    <span className={styles.packText}>
                      <b className={styles.packName}>{p.label}</b>
                      {(bounds || p.pickup || p.eligibility) && (
                        <span className={clsx('t-small t-muted', styles.packFacts)}>
                          {[
                            bounds,
                            p.pickup ? t('detail.pack.pickup') : null,
                            p.eligibility ? t('detail.pack.freeEntry') : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      )}
                      {p.popular && e.packs.length > 1 && (
                        <Pill tone="saffron" className={styles.popular}>
                          {t('detail.pack.popular')}
                        </Pill>
                      )}
                    </span>
                    {price !== null && <b className={clsx('t-display', styles.packPrice)}>{price}</b>}
                  </OptionCard>
                );
              })}
            </div>
            {pack?.description && e.packs.length > 1 && (
              <p className={clsx('t-small t-muted', styles.packDesc)}>{pack.description}</p>
            )}
          </section>

          {addons.length > 0 && (
            <section className={styles.esec}>
              <h2 className="t-display">{t('detail.addons')}</h2>
              <div className={styles.adds}>
                {addons.map((a) => {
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
            <h2 className="t-display">{t('detail.programme')}</h2>
            <p className={styles.program}>{e.description}</p>
          </section>

          <section className={styles.esec} aria-label={t('detail.practical')}>
            <div className={styles.ie}>
              <div>
                <b>{t('detail.included')}</b>
                {e.included}
              </div>
              <div>
                <b>{t('detail.excluded')}</b>
                {e.excluded}
              </div>
              <div>
                <b>{t('detail.bring')}</b>
                {e.bring}
              </div>
              <div>
                <b>{t('detail.meetingPoint')}</b>
                {e.meetingPoint}
              </div>
            </div>
          </section>

          <section className={styles.esec}>
            <h2 className="t-display">{t('detail.reviews')}</h2>
            {e.rating ? (
              <div className={styles.rated}>
                <b className="t-display">{f.number(e.rating.average, 1)}</b>
                <Stars value={e.rating.average} label={t('detail.rating')} />
                <span className="t-small t-muted">{t.rich('detail.ratingCount', { count: e.rating.count })}</span>
              </div>
            ) : (
              <EmptyState icon="star" title={t('detail.noReviews')} compact className={styles.reviews}>
                {t('detail.noReviewsText')}
              </EmptyState>
            )}
          </section>
        </div>
      </div>

      <MoreExperiences experience={e} />

      <StickyActionBar
        amount={q ? money(q.total) : <Skeleton width={110} height={22} radius={6} />}
        caption={
          sel
            ? `${t('party.short', { count: participants })} · ${f.dayShort(sel.date)}${sel.time && (day?.times?.length ?? 0) > 1 ? ` · ${sel.time}` : ''}`
            : t('detail.chooseDate')
        }
        action={
          <Button variant="saffron" disabled={!bookable} onClick={book}>
            {t('detail.book')}
          </Button>
        }
      />
    </div>
  );
}

/**
 * «Autres expériences à …» (API-ACT-16, legacy `ActivityCrossSell` on the detail page): the city's other
 * experiences with a departure in the next two weeks, best rated first. Only when activities are on; hidden
 * while loading, on an error and when there is none (as the legacy rail).
 */
function MoreExperiences({ experience: e }: { experience: Experience }) {
  const t = useT(messages);
  const config = usePlatformConfig().data;
  const rail = useCrossSellExperiences({ city: e.city, limit: 5 }, !!config?.activitiesEnabled);
  const others = (rail.data ?? []).filter((x) => x.id !== e.id).slice(0, 4);
  if (!config?.activitiesEnabled || !others.length) return null;
  return (
    <section className={clsx('l-section', styles.more)} aria-labelledby="exp-more">
      <div className="l-section-head">
        <div>
          <h2 id="exp-more" className={clsx('t-display t-h2', styles.moreTitle)}>
            {t.rich('detail.more.title', {
              city: e.city,
              serif: (c) => <span className={clsx('t-serif', styles.moreSerif)}>{c}</span>,
            })}
          </h2>
          <p className={clsx('t-small t-muted', styles.moreText)}>{t('detail.more.text')}</p>
        </div>
        <ButtonLink variant="ghost" size="sm" to={paths.experiences}>
          {t('detail.more.all')}
          <Icon name="arrowRight" size={16} strokeWidth={2.2} />
        </ButtonLink>
      </div>
      <div className={styles.moreGrid}>
        {others.map((x) => (
          <ExperienceCard key={x.id} experience={x} />
        ))}
      </div>
    </section>
  );
}

/** Loading layout: same grid and heights as the page. */
function DetailSkeleton() {
  const t = useT(messages);
  return (
    <div className="l-wrap m-page" aria-busy="true" aria-label={t('detail.loading')}>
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
