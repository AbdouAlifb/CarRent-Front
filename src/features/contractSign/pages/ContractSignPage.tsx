import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { Seo } from '@/components/seo/Seo';
import { Alert, Button, Checkbox, EmptyState, LogoMark, Segmented, Skeleton, TextField } from '@/design-system';
import { useLocale } from '@/i18n';
import { ApiError } from '@/services/api';
import type { ContractSignOpen, ContractSignTeaser, ContractSnapshot } from '@/services/domain';
import { signErrorCode } from '@/services/http/mappers/contractSign';
import { useContractSign, useContractSignOpen, useContractSignView } from '@/services/queries';
import { SignaturePad, type SignaturePadHandle } from '../components/SignaturePad';
import { SIGN_LANG_NAMES, SIGN_LANGS, signT, type SignLang, type SignT } from '../i18n';
import {
  amount,
  cautionKey,
  cleanCode,
  errorScreen,
  formatDay,
  fuelKey,
  idLabelKey,
  initialLang,
  ltrPlate,
  moroccoMoment,
  tokenFromHash,
} from '../logic';
import styles from './ContractSignPage.module.css';

type Screen = 'invalid' | 'expired' | 'cancelled' | 'closed' | 'locked';

/**
 * Remote contract signing (agency pack Phase 5): `/contrat/signer#t=<token>`, opened from the WhatsApp link the agency
 * sends. No session: the token (in the URL fragment, never sent to a server log) and the last 4 characters of the
 * customer's ID number are the credentials. Steps: the link (no personal data) → the code → the contract the server
 * built → consent + signature → the receipt (the same link shows it for 30 days; « Imprimer » keeps a copy).
 * French, Arabic (right to left) and English, switched on the page itself.
 */
export default function ContractSignPage() {
  const location = useLocation();
  const token = useMemo(() => tokenFromHash(location.hash), [location.hash]);
  const siteLocale = useLocale();
  const [lang, setLang] = useState<SignLang>(() => initialLang(siteLocale, typeof navigator === 'undefined' ? [] : navigator.languages ?? []));
  const t = useMemo(() => signT(lang), [lang]);
  const view = useContractSignView(token);

  let body: ReactNode;
  if (!token) body = <ErrorScreen t={t} screen="invalid" />;
  else if (view.isPending) {
    body = (
      <div className={styles.card} aria-busy="true">
        <Skeleton height={30} width="70%" />
        <Skeleton height={18} width="45%" />
        <Skeleton height={120} radius={16} />
      </div>
    );
  } else if (view.isError) {
    const screen = errorScreen(signErrorCode(view.error), view.error instanceof ApiError ? view.error.details.status : undefined);
    body = screen ? <ErrorScreen t={t} screen={screen} /> : <ErrorScreen t={t} onRetry={() => view.refetch()} />;
  } else {
    const state = view.data.state;
    if (state === 'signed_in_person') {
      body = (
        <EmptyState icon="check" title={t('inPerson.title')}>
          {t('inPerson.body')}
        </EmptyState>
      );
    } else if (state === 'pending' || state === 'signed') body = <Flow t={t} lang={lang} token={token} teaser={view.data} />;
    else body = <ErrorScreen t={t} screen={state === 'expired' || state === 'locked' || state === 'cancelled' || state === 'closed' ? state : 'invalid'} />;
  }

  return (
    <div className={`l-wrap m-page ${styles.page}`} dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <Seo title={t('seoTitle')} description={t('seoDescription')} noindex />
      <div className={styles.langs}>
        <LogoMark size={36} className={styles.logo} />
        <Segmented
          label={t('lang.label')}
          value={lang}
          onChange={(v) => setLang(v as SignLang)}
          options={SIGN_LANGS.map((value) => ({ value, label: SIGN_LANG_NAMES[value] }))}
        />
      </div>
      {body}
    </div>
  );
}

function ErrorScreen({ t, screen, onRetry }: { t: SignT; screen?: Screen; onRetry?: () => void }) {
  if (!screen) {
    return (
      <EmptyState icon="alert" title={t('error.generic.title')} actions={<Button onClick={onRetry}>{t('error.retry')}</Button>}>
        {t('error.generic.body')}
      </EmptyState>
    );
  }
  return (
    <EmptyState icon="lock" title={t(`error.${screen}.title`)}>
      {t(`error.${screen}.body`)}
    </EmptyState>
  );
}

function Flow({ t, lang, token, teaser }: { t: SignT; lang: SignLang; token: string; teaser: ContractSignTeaser }) {
  const [code, setCode] = useState('');
  const [attemptsLeft, setAttemptsLeft] = useState(teaser.attemptsLeft);
  const [opened, setOpened] = useState<ContractSignOpen | null>(null);
  const [screen, setScreen] = useState<Screen | null>(null);
  const [codeError, setCodeError] = useState('');
  const open = useContractSignOpen();

  const submitCode = (value = code) => {
    if (value.length !== 4) {
      setCodeError(t('code.required'));
      return;
    }
    setCodeError('');
    open.mutate(
      { token, code: value },
      {
        onSuccess: setOpened,
        onError: (e) => {
          const c = signErrorCode(e);
          if (c === 'WRONG_CODE') {
            // The server counts the attempts (the lock is on the rental): its number, else one less than shown.
            const server = e instanceof ApiError ? e.details.attemptsLeft : undefined;
            const left = typeof server === 'number' ? server : Math.max(0, attemptsLeft - 1);
            setAttemptsLeft(left);
            setCodeError(t('code.wrong', { count: left }));
          } else setScreen(errorScreen(c, e instanceof ApiError ? e.details.status : undefined) ?? null);
        },
      },
    );
  };

  if (screen) return <ErrorScreen t={t} screen={screen} />;
  if (opened?.state === 'signed' && opened.snapshot) return <Receipt t={t} lang={lang} receipt={opened} agency={teaser.agencyName} />;
  if (opened?.snapshot) {
    return (
      <SignStep
        t={t}
        lang={lang}
        token={token}
        code={code}
        opened={opened}
        agency={teaser.agencyName}
        onSigned={() => open.mutate({ token, code }, { onSuccess: setOpened })}
        onScreen={setScreen}
      />
    );
  }

  const start = formatDay(teaser.start);
  const end = formatDay(teaser.end);
  return (
    <div className={styles.card}>
      <header className={styles.head}>
        <p className={styles.agency} dir="auto">
          {teaser.agencyName}
          {teaser.agencyCity ? ` · ${teaser.agencyCity}` : ''}
        </p>
        <h1 className="t-h2">{t('teaser.title')}</h1>
        <p className={styles.vehicle}>
          <span dir="auto">{teaser.vehicleLabel}</span>
          {teaser.plate && <span className={styles.plate}>{ltrPlate(teaser.plate)}</span>}
        </p>
        {start && end && <p className="t-muted">{t('teaser.dates', { start, end })}</p>}
        {teaser.contractNumber && <p className="t-muted">{t('teaser.contract', { number: teaser.contractNumber })}</p>}
      </header>
      <Alert tone="ok" icon="info">{t(teaser.kind === 'departure' ? 'teaser.kind.departure' : 'teaser.kind.terms')}</Alert>
      <form
        className={styles.section}
        onSubmit={(e) => {
          e.preventDefault();
          submitCode();
        }}
      >
        <TextField
          label={t('code.label')}
          hint={t('code.hint')}
          error={codeError || undefined}
          value={code}
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={4}
          dir="ltr"
          className={styles.code}
          data-testid="sign-code"
          onChange={(e) => setCode(cleanCode(e.target.value))}
        />
        <Button type="submit" variant="primary" block loading={open.isPending} data-testid="sign-open">
          {t('code.submit')}
        </Button>
        {teaser.state === 'pending' && teaser.expiresAt && (
          <p className={styles.small}>{t('teaser.expires', { date: moroccoMoment(teaser.expiresAt).date })}</p>
        )}
        <p className={styles.small}>{t('privacy', { agency: teaser.agencyName })}</p>
      </form>
    </div>
  );
}

function SignStep({
  t,
  lang,
  token,
  code,
  opened,
  agency,
  onSigned,
  onScreen,
}: {
  t: SignT;
  lang: SignLang;
  token: string;
  code: string;
  opened: ContractSignOpen;
  agency: string;
  onSigned: () => void;
  onScreen: (s: Screen) => void;
}) {
  const pad = useRef<SignaturePadHandle>(null);
  const [points, setPoints] = useState(0);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const sign = useContractSign();
  const snapshot = opened.snapshot as ContractSnapshot;
  const changed = opened.changed;

  const submit = async () => {
    if (!consent) return setError(t('sign.consentRequired'));
    const drawn = pad.current?.points() ?? 0;
    if (drawn < 10) return setError(t('sign.empty'));
    const blob = await pad.current?.toBlob();
    if (!blob) return setError(t('sign.error'));
    setError('');
    sign.mutate(
      // The exact sentence ticked and the page's language go into the signature's evidence.
      { token, code, signature: blob, points: drawn, consent: { text: t('sign.consent'), lang } },
      {
        onSuccess: onSigned,
        onError: (e) => {
          const c = signErrorCode(e);
          const screen = errorScreen(c, e instanceof ApiError ? e.details.status : undefined);
          if (screen) onScreen(screen);
          else if (c === 'CONTRACT_CHANGED') setError(t('changed'));
          else if (c === 'ALREADY_SIGNED') onSigned();
          else setError(t('sign.error'));
        },
      },
    );
    return undefined;
  };

  return (
    <div className={styles.card}>
      <Contract t={t} lang={lang} snapshot={snapshot} />
      {changed ? (
        <Alert tone="warn">{t('changed')}</Alert>
      ) : (
        <section className={styles.section} aria-labelledby="sign-title">
          <h2 id="sign-title" className={styles.sectionTitle}>
            {t('sign.title')}
          </h2>
          <p className="t-muted">{t('sign.hint')}</p>
          <div dir="ltr">
            <SignaturePad ref={pad} label={t('sign.pad')} onChange={setPoints} />
          </div>
          <div className={styles.row}>
            <Button variant="ghost" onClick={() => pad.current?.clear()} disabled={points === 0}>
              {t('sign.clear')}
            </Button>
          </div>
          <Checkbox checked={consent} onChange={setConsent} id="sign-consent">
            {t('sign.consent')}
          </Checkbox>
          {error && <Alert tone="error">{error}</Alert>}
          <Button variant="primary" block loading={sign.isPending} onClick={submit} data-testid="sign-submit">
            {t('sign.submit')}
          </Button>
          <p className={styles.small}>{t('sign.legal')}</p>
          <p className={styles.small}>{t('privacy', { agency })}</p>
        </section>
      )}
    </div>
  );
}

function Receipt({ t, lang, receipt, agency }: { t: SignT; lang: SignLang; receipt: ContractSignOpen; agency: string }) {
  const when = moroccoMoment(receipt.signedAt);
  return (
    <div className={`${styles.card} ${styles.printable}`}>
      <Alert tone="ok">
        <strong>{t('done.title')}</strong> · {t('done.body', { agency })}
      </Alert>
      <Contract t={t} lang={lang} snapshot={receipt.snapshot as ContractSnapshot} />
      <section className={styles.section}>
        {receipt.signatureImage && <img className={styles.signature} src={receipt.signatureImage} alt={t('sign.title')} />}
        {when.date && <p className={styles.strong}>{t('done.when', { date: when.date, time: when.time })}</p>}
        {receipt.evidenceHash && (
          <p className={styles.hash} dir="ltr">
            {t('done.hash', { hash: receipt.evidenceHash })}
          </p>
        )}
        {receipt.kind === 'terms' && <p className="t-muted">{t('done.terms')}</p>}
      </section>
      <div className={styles.noPrint}>
        <Button variant="primary" block onClick={() => window.print()}>
          {t('done.print')}
        </Button>
        <p className={styles.small}>{t('done.keep')}</p>
      </div>
    </div>
  );
}

function Row({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  if (!value) return null;
  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value} dir={ltr ? 'ltr' : 'auto'}>
        {value}
      </span>
    </div>
  );
}

function Contract({ t, lang, snapshot: s }: { t: SignT; lang: SignLang; snapshot: ContractSnapshot }) {
  const money = (v: number) => `${amount(v)} ${t('currency')}`;
  const caution = cautionKey(s.caution.type);
  const fuel = s.departure ? fuelKey(s.departure.fuel) : null;
  const name = [s.driver.firstName, s.driver.lastName].filter(Boolean).join(' ');
  return (
    <article className={styles.contract} data-testid="contract">
      <header className={styles.head}>
        <h1 className="t-h2">{t('contract.title')}</h1>
        {s.contractNumber && <p className={styles.strong}>{t('contract.number', { number: s.contractNumber })}</p>}
        {s.issuedOn && <p className="t-muted">{t('contract.issued', { date: formatDay(s.issuedOn) })}</p>}
      </header>

      <Block title={t('section.agency')}>
        <Row label={t('f.name')} value={s.agency.name} />
        <Row label={t('f.address')} value={s.agency.address} />
        <Row label={t('f.phone')} value={s.agency.phone} ltr />
        <Row label={t('f.ice')} value={s.agency.ice} ltr />
        <Row label={t('f.rc')} value={s.agency.rc} ltr />
      </Block>

      <Block title={t('section.driver')}>
        <Row label={t('f.name')} value={name} />
        <Row label={t(idLabelKey(s.driver.idType))} value={s.driver.idNumber} ltr />
        <Row label={t('f.licence')} value={s.driver.licenceNumber} ltr />
        <Row label={t('f.birthDate')} value={formatDay(s.driver.birthDate)} ltr />
      </Block>

      {s.secondDriver && (
        <Block title={t('section.secondDriver')}>
          <Row label={t('f.name')} value={[s.secondDriver.firstName, s.secondDriver.lastName].filter(Boolean).join(' ')} />
          <Row label={t('f.id')} value={s.secondDriver.idNumber} ltr />
        </Block>
      )}

      <Block title={t('section.vehicle')}>
        <Row label={t('f.type')} value={t(s.vehicle.type === 'bike' ? 'type.bike' : 'type.car')} />
        <Row label={t('f.vehicle')} value={s.vehicle.label} />
        <Row label={t('f.plate')} value={ltrPlate(s.vehicle.plate)} ltr />
      </Block>

      <Block title={t('section.rental')}>
        <Row label={t('f.start')} value={s.rental.pickupTime ? t('at', { date: formatDay(s.rental.start), time: s.rental.pickupTime }) : formatDay(s.rental.start)} />
        <Row label={t('f.end')} value={s.rental.returnTime ? t('at', { date: formatDay(s.rental.end), time: s.rental.returnTime }) : formatDay(s.rental.end)} />
        <Row label={t('f.days')} value={s.rental.days ? t('days', { count: s.rental.days }) : ''} />
      </Block>

      <Block title={t('section.price')}>
        <Row label={t('f.perDay')} value={s.price.perDay ? money(s.price.perDay) : ''} />
        <Row label={t('f.rental')} value={money(s.price.rental)} />
        {s.price.extras.map((e, i) => (
          <Row key={i} label={e.label} value={money(e.amount)} />
        ))}
        <div className={`${styles.field} ${styles.total}`}>
          <span className={styles.label}>{t('f.total')}</span>
          <span className={styles.value}>{money(s.price.total)}</span>
        </div>
        <Row
          label={t('f.caution')}
          value={
            s.caution.type === 'none' && !s.caution.amount
              ? t('caution.none')
              : [s.caution.amount ? money(s.caution.amount) : '', caution ? t(caution) : s.caution.label].filter(Boolean).join(' · ')
          }
        />
      </Block>

      {s.departure && (
        <Block title={t('section.departure')}>
          <Row label={t('f.km')} value={s.departure.kilometers === null ? '' : `${amount(s.departure.kilometers)} km`} />
          <Row label={t('f.fuel')} value={fuel ? t(fuel) : s.departure.fuel} />
          <Row label={t('f.comments')} value={s.departure.comments} />
          {s.departure.diagram && (
            <img
              className={styles.diagram}
              src={s.departure.diagram}
              alt={t('f.diagram')}
            />
          )}
        </Block>
      )}

      <Block title={t('section.terms')}>
        {/* The server's own text: exactly what is hashed and signed (never a translated copy). */}
        {lang !== 'fr' && <p className={styles.small}>{t('terms.original')}</p>}
        <p className={styles.terms} lang="fr" dir="ltr">
          {s.terms}
        </p>
      </Block>
    </article>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.block}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      <div className={styles.fields}>{children}</div>
    </section>
  );
}
