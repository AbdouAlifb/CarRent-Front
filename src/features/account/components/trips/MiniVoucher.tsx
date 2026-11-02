import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { Button } from '@/design-system';
import { useT } from '@/i18n';
import { messages } from '../../i18n';
import styles from './MiniVoucher.module.css';

interface MiniVoucherProps {
  reference: string;
  pin: string;
  /** Offers the PDF voucher when the backend has one. */
  onDownload?: () => void;
  downloading?: boolean;
}

/** Compact booking voucher (`.mini-v`): QR, reference and the PIN, hidden until asked; the PDF when available. */
export function MiniVoucher({ reference, pin, onDownload, downloading }: MiniVoucherProps) {
  const t = useT(messages);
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
          title={t('voucher.qr', { ref: reference })}
        />
      </span>
      <div className={styles.text}>
        <span className={styles.ref}>
          {t.rich('voucher.ref', { ref: <span className={styles.refCode}>{reference}</span> })}
        </span>
        <b className={styles.pin}>
          PIN{' '}
          {shown ? (
            pin
          ) : (
            <>
              <span aria-hidden="true">••••</span>
              <span className="u-visually-hidden">{t('voucher.hidden')}</span>
            </>
          )}
        </b>
        {onDownload && (
          <button
            type="button"
            className={styles.pdf}
            disabled={downloading}
            aria-label={t('voucher.download', { ref: reference })}
            onClick={onDownload}
          >
            {downloading ? t('voucher.downloading') : t('voucher.downloadPdf')}
          </button>
        )}
      </div>
      <Button variant="white" size="sm" aria-pressed={shown} onClick={() => setShown((s) => !s)}>
        {shown ? t('voucher.hide') : t('voucher.show')}
      </Button>
    </div>
  );
}
