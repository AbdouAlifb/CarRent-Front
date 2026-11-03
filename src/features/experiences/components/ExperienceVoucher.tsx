import clsx from 'clsx';
import { QRCodeSVG } from 'qrcode.react';
import { useFormat } from '@/app/state/preferences';
import { Pill } from '@/design-system';
import { useT } from '@/i18n';
import type { Booking } from '@/services/domain';
import { messages } from '../i18n';
import styles from './ExperienceVoucher.module.css';

/**
 * Experience voucher (`.vou`): ticket with a cut-out, QR, mono reference and PIN. The QR carries the signed
 * token the provider scans once the voucher is issued (at confirmation), else the reference.
 */
export function ExperienceVoucher({ booking: b }: { booking: Booking }) {
  const t = useT(messages);
  const f = useFormat();
  const confirmed = b.status === 'confirmed';
  return (
    <div className={styles.vou} aria-label={t('voucher.label', { ref: b.ref })} role="group">
      <div className={styles.top}>
        <div className={styles.head}>
          <span className={clsx('t-mono', styles.kicker)}>{t('voucher.kicker')}</span>
          <Pill tone={confirmed ? 'saffron' : 'warn'}>{confirmed ? t('voucher.confirmed') : t('voucher.pending')}</Pill>
        </div>
        <div className={styles.item}>
          <span className={styles.thumb}>
            <img src={b.image} alt="" />
          </span>
          <div className={styles.itemText}>
            <b className="t-display">{b.title}</b>
            <span>{b.place}</span>
          </div>
        </div>
        <div className={styles.facts}>
          <div>
            <span>{t('voucher.date')}</span>
            <b>
              {f.dayShort(b.start)} · {b.pickupTime}
            </b>
          </div>
          <div>
            <span>{t('voucher.pin')}</span>
            <b className="t-mono">{b.pin || '—'}</b>
          </div>
        </div>
      </div>
      <div className={styles.cut}>
        <i />
      </div>
      <div className={styles.bottom}>
        <div className={styles.qr}>
          <QRCodeSVG
            value={b.qrToken ?? b.ref}
            size={112}
            level="M"
            marginSize={0}
            title={t('voucher.qr', { ref: b.ref })}
          />
        </div>
        <div className={styles.refs}>
          <span>{t('voucher.ref')}</span>
          <b className={clsx('t-mono', styles.ref)}>{b.ref}</b>
          <span className={styles.paidLabel}>{confirmed ? t('voucher.paid') : t('voucher.held')}</span>
          <b className={styles.paid}>{f.money(b.payOnline)}</b>
        </div>
      </div>
    </div>
  );
}
