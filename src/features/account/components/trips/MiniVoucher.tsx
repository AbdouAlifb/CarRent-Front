import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { Button } from '@/design-system';
import styles from './MiniVoucher.module.css';

/** Compact booking voucher (`.mini-v`): QR, reference and the PIN, hidden until asked. */
export function MiniVoucher({ reference, pin }: { reference: string; pin: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className={styles.voucher}>
      <span className={styles.qr}>
        <QRCodeSVG
          value={reference}
          size={42}
          marginSize={0}
          minVersion={2}
          fgColor="#0E1A14"
          bgColor="#FFFFFF"
          title={`QR code de la réservation ${reference}`}
        />
      </span>
      <div className={styles.text}>
        <span className={styles.ref}>Bon de réservation · {reference}</span>
        <b className={styles.pin}>
          PIN{' '}
          {shown ? (
            pin
          ) : (
            <>
              <span aria-hidden="true">••••</span>
              <span className="u-visually-hidden">masqué</span>
            </>
          )}
        </b>
      </div>
      <Button variant="white" size="sm" aria-pressed={shown} onClick={() => setShown((s) => !s)}>
        {shown ? 'Masquer' : 'Afficher'}
      </Button>
    </div>
  );
}
