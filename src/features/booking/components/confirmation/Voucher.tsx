import clsx from 'clsx';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { Icon, Pill } from '@/design-system';
import { formatDayShort } from '@/lib/format';
import type { Booking } from '@/services/domain';
import styles from './Voucher.module.css';

/** Voucher (`.vou`): blurred QR while an agency confirms, then the QR of the reference, the reference and the PIN. */
export function Voucher({ booking: b }: { booking: Booking }) {
  const confirmed = b.status === 'confirmed';
  const [showPin, setShowPin] = useState(false);
  return (
    <div className={styles.vou}>
      <div className={styles.top}>
        <div className={styles.topHead}>
          <span className={clsx('t-mono', styles.kicker)}>BON DE RÉSERVATION</span>
          <Pill tone={confirmed ? 'lime' : 'warn'}>{confirmed ? 'Confirmé' : 'En attente'}</Pill>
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
            <span>Départ</span>
            <b>
              {formatDayShort(b.start)} · {b.pickupTime}
            </b>
          </div>
          <div>
            <span>Retour</span>
            <b>
              {formatDayShort(b.end)} · {b.returnTime}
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
                title={`QR code de la réservation ${b.ref}`}
              />
            </div>
            <div className={styles.info}>
              <span className={styles.label}>N° de réservation</span>
              <b className={clsx('t-mono', styles.ref)}>{b.ref}</b>
              <div className={styles.pinbox}>
                <b className="t-mono" aria-label={showPin ? `Code PIN ${b.pin}` : 'Code PIN masqué'}>
                  {showPin ? b.pin : '••••'}
                </b>
                <button type="button" aria-pressed={showPin} onClick={() => setShowPin((s) => !s)}>
                  {showPin ? 'Masquer' : 'Afficher'}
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
              <b className={styles.waitTitle}>En attente de confirmation</b>
              <p className={styles.waitText}>
                Le QR code, le numéro de réservation et le code PIN sont générés dès qu'une agence confirme.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
