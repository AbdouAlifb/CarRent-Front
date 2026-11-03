import clsx from 'clsx';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { useFormat } from '@/app/state/preferences';
import { Icon, Pill } from '@/design-system';
import { useT } from '@/i18n';
import type { Booking } from '@/services/domain';
import { messages } from '../../i18n';
import styles from './Voucher.module.css';

/** Voucher (`.vou`): blurred QR while an agency confirms, then the QR of the reference, the reference and the PIN. */
export function Voucher({ booking: b }: { booking: Booking }) {
  const confirmed = b.status === 'confirmed';
  const [showPin, setShowPin] = useState(false);
  const t = useT(messages);
  const f = useFormat();
  return (
    <div className={styles.vou}>
      <div className={styles.top}>
        <div className={styles.topHead}>
          <span className={clsx('t-mono', styles.kicker)}>{t('voucher.kicker')}</span>
          <Pill tone={confirmed ? 'lime' : 'warn'}>{confirmed ? t('voucher.confirmed') : t('voucher.pending')}</Pill>
        </div>
        <div className={styles.car}>
          <span className={styles.th}>
            <img src={b.image} alt={b.title} />
          </span>
          <div className={styles.carText}>
            <b className="t-display">{b.title}</b>
            <span>{b.place}</span>
          </div>
        </div>
        <div className={styles.when}>
          <div>
            <span>{t('voucher.pickup')}</span>
            <b>
              {f.dayShort(b.start)} · {b.pickupTime}
            </b>
          </div>
          <div>
            <span>{t('voucher.return')}</span>
            <b>
              {f.dayShort(b.end)} · {b.returnTime}
            </b>
          </div>
        </div>
      </div>
      <div className={styles.cut} aria-hidden="true">
        <i />
      </div>
      <div className={styles.body}>
        {confirmed ? (
          <>
            <div className={clsx(styles.qr, styles.qrOk)}>
              <QRCodeSVG
                value={b.ref}
                size={112}
                marginSize={0}
                minVersion={2}
                fgColor="#0E1A14"
                bgColor="#FFFFFF"
                title={t('voucher.qr', { ref: b.ref })}
              />
            </div>
            <div className={styles.info}>
              <span className={styles.label}>{t('voucher.ref')}</span>
              <b className={clsx('t-mono', styles.ref)}>{b.ref}</b>
              <div className={styles.pinbox}>
                <b className="t-mono" aria-label={showPin ? t('voucher.pin', { pin: b.pin }) : t('voucher.pinHidden')}>
                  {showPin ? b.pin : '••••'}
                </b>
                <button type="button" aria-pressed={showPin} onClick={() => setShowPin((s) => !s)}>
                  {showPin ? t('voucher.hidePin') : t('voucher.showPin')}
                </button>
              </div>
              <span className={styles.label}>{b.agency}</span>
            </div>
          </>
        ) : (
          <>
            <div className={clsx(styles.qr, styles.qrWait)} aria-hidden="true">
              <QRCodeSVG
                value="cardnd-pending"
                size={112}
                marginSize={0}
                minVersion={2}
                fgColor="#0E1A14"
                bgColor="#FFFFFF"
              />
              <span className={styles.spin}>
                <Icon name="spinner" size={34} strokeWidth={2.4} />
              </span>
            </div>
            <div className={styles.info}>
              <b className={styles.waitTitle}>{t('voucher.waitTitle')}</b>
              <p className={styles.waitText}>{t('voucher.waitText')}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
