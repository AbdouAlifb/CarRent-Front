import clsx from 'clsx';
import { paths } from '@/app/paths';
import { ButtonLink, Icon } from '@/design-system';
import { ns, useT } from '@/i18n';
import { messages } from '../../i18n';
import styles from './PartnerBlock.module.css';

/** Forest-green block for rental agencies (`.partner`), linking to the partner page. */
export function PartnerBlock() {
  const t = useT(messages);
  const ts = useT(ns.shell);
  return (
    <section className="l-wrap l-section">
      <div className={styles.partner}>
        <div className={styles.copy}>
          <span className={clsx('t-eyebrow', styles.eb)}>{t('partner.eyebrow')}</span>
          <h2 className={clsx('t-display t-h2', styles.h2)}>
            {t.rich('partner.title', { serif: (c) => <span className="t-serif">{c}</span> })}
          </h2>
          <p className={styles.p}>{t('partner.text')}</p>
          <div>
            <ButtonLink variant="lime" to={paths.partner}>
              {ts('becomePartner')}
              <Icon name="arrowRight" size={17} strokeWidth={2.2} />
            </ButtonLink>
          </div>
        </div>
        <div className={styles.stat}>
          <div>
            <b className="t-display">20</b>
            <span>{t('partner.cities')}</span>
          </div>
          <div>
            <b className="t-display">{t.rich('partner.first', { sup: (c) => <sup>{c}</sup> })}</b>
            <span>{t('partner.firstText')}</span>
          </div>
          <div>
            <b className="t-display">{t('partner.all')}</b>
            <span>{t('partner.allText')}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
