import { paths } from '@/app/paths';
import { Seo } from '@/components/seo/Seo';
import { ButtonLink, Icon } from '@/design-system';
import { useT } from '@/i18n';
import { PartnerCta } from '../components/PartnerCta';
import { PartnerFaq } from '../components/PartnerFaq';
import { PartnerHero } from '../components/PartnerHero';
import { SectionHead } from '../components/PartnerSections';
import { PhoneShot } from '../components/PhoneShot';
import { EXTRAS, FEATURES, OPTION_MONTHLY, PLANS, SHOT_HEIGHT, SHOT_WIDTH } from '../content';
import { messages } from '../i18n';
import { softwareFaq, softwareSeo } from '../seo';
import styles from './SoftwarePage.module.css';

/**
 * «Logiciel de gestion pour agence de location» (Decision 126): the agency app's features, the rental contract, the
 * prices and a FAQ, for agencies that search for rental software. Not in the client navigation: reached from the
 * footer and «Devenir partenaire» (`/join-us`), which stays the ads' landing page and the sign-up guide.
 * Only features that are live for every agency are listed (see `FEATURES`).
 */
export default function SoftwarePage() {
  const t = useT(messages);
  const head = softwareSeo(t);

  return (
    <div className="l-wrap m-page">
      <Seo title={head.title} description={head.description} path={head.path} jsonLd={head.jsonLd} />
      <PartnerHero
        copy="soft.hero"
        page="agency_software"
        action={(className) => (
          <ButtonLink to={paths.partner} className={`${className} ${styles.linkButton}`}>
            {t('soft.hero.guide')}
            <Icon name="arrowRight" size={18} strokeWidth={2.2} />
          </ButtonLink>
        )}
      />

      <section className="l-section">
        <SectionHead
          eyebrow={t('soft.features.eyebrow')}
          lead={t('soft.features.lead')}
          accent={t('soft.features.accent')}
        />
        <ul className={styles.features}>
          {FEATURES.map((f) => (
            <li key={f.id} className={styles.feature}>
              <PhoneShot
                className={styles.shot}
                src={f.image}
                alt={t(`soft.feature.${f.id}.alt`)}
                width={SHOT_WIDTH}
                height={SHOT_HEIGHT}
              />
              <h3 className="t-display t-h3">{t(`soft.feature.${f.id}.title`)}</h3>
              <p className="t-small t-muted">{t(`soft.feature.${f.id}.text`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="l-section">
        <SectionHead
          eyebrow={t('soft.contract.eyebrow')}
          lead={t('soft.contract.lead')}
          accent={t('soft.contract.accent')}
        />
        <p className={styles.prose}>{t('soft.contract.text')}</p>
      </section>

      <section className="l-section">
        <SectionHead eyebrow={t('soft.extras.eyebrow')} lead={t('soft.extras.lead')} accent={t('soft.extras.accent')} />
        <ul className={styles.extras}>
          {EXTRAS.map((x) => (
            <li key={x.id}>
              <span className={styles.extraIcon}>
                <Icon name={x.icon} size={24} strokeWidth={1.9} />
              </span>
              <h3>{t(`soft.extra.${x.id}.title`)}</h3>
              <p>{t(`soft.extra.${x.id}.text`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="l-section">
        <SectionHead
          eyebrow={t('soft.pricing.eyebrow')}
          lead={t('soft.pricing.lead')}
          accent={t('soft.pricing.accent')}
        />
        <ul className={styles.plans}>
          {PLANS.map((p) => (
            <li key={p.id} className={styles.plan}>
              <h3 className="t-display t-h3">{t(`soft.plan.${p.id}.name`)}</h3>
              <p className="t-small t-muted">{t(`soft.plan.${p.id}.text`)}</p>
              <p className={styles.price}>
                <b>{t('soft.plan.price', { amount: p.monthly })}</b> <span>{t('soft.plan.per')}</span>
              </p>
              <ul className={styles.planFeatures}>
                {p.features.map((k) => (
                  <li key={k}>
                    <Icon name="check" size={16} strokeWidth={2.6} />
                    {t(`soft.planFeature.${k}`)}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <ul className={styles.notes}>
          <li>{t('soft.pricing.trial')}</li>
          <li>{t('soft.pricing.option', { amount: OPTION_MONTHLY })}</li>
          <li>{t('soft.pricing.yearly')}</li>
          <li>{t('soft.pricing.who')}</li>
        </ul>
      </section>

      <section className="l-section">
        <SectionHead eyebrow={t('soft.faq.eyebrow')} lead={t('soft.faq.lead')} accent={t('soft.faq.accent')} />
        <PartnerFaq items={softwareFaq(t)} />
      </section>

      <PartnerCta page="agency_software" />
    </div>
  );
}
