import clsx from 'clsx';
import { QRCodeSVG } from 'qrcode.react';
import { useMoney } from '@/app/state/preferences';
import { Pill } from '@/design-system';
import { formatDayShort } from '@/lib/format';
import type { Booking } from '@/services/domain';
import styles from './ExperienceVoucher.module.css';

/**
 * Experience voucher (`.vou`): ticket with a cut-out, QR, mono reference and PIN. The QR carries the signed
 * token the provider scans once the voucher is issued (at confirmation), else the reference.
 */
export function ExperienceVoucher({ booking: b }: { booking: Booking }) {
  const money = useMoney();
  const confirmed = b.status === 'confirmed';
  return (
    <div className={styles.vou} aria-label={`Bon d’expérience ${b.ref}`} role="group">
      <div className={styles.top}>
        <div className={styles.head}>
          <span className={clsx('t-mono', styles.kicker)}>BON D’EXPÉRIENCE</span>
          <Pill tone={confirmed ? 'saffron' : 'warn'}>{confirmed ? 'Confirmé' : 'En attente'}</Pill>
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
            <span>Date</span>
            <b>
              {formatDayShort(b.start)} · {b.pickupTime}
            </b>
          </div>
          <div>
            <span>Code PIN</span>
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
            title={`QR code de la réservation ${b.ref}`}
          />
        </div>
        <div className={styles.refs}>
          <span>N° de réservation</span>
          <b className={clsx('t-mono', styles.ref)}>{b.ref}</b>
          <span className={styles.paidLabel}>{confirmed ? 'Total payé' : 'Total pré-autorisé'}</span>
          <b className={styles.paid}>{money(b.payOnline)}</b>
        </div>
      </div>
    </div>
  );
}
