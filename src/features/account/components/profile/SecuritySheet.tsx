import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { Alert, Button, Sheet, useToast } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { User } from '@/services/domain';
import { useForgotPassword } from '@/services/queries';
import { messages } from '../../i18n';
import styles from './ProfileSheets.module.css';

/**
 * «Sécurité»: the server e-mails a 6-digit code to the account address (AU-08); the client then chooses the new
 * password on the reset page, which already knows the account (kept by «forgotPassword» for this tab).
 */
export function SecuritySheet({ user, onClose }: { user: User; onClose: () => void }) {
  const t = useT(messages);
  const tc = useT(ns.common);
  const send = useForgotPassword();
  const toast = useToast();
  const navigate = useNavigate();
  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      eyebrow={t('profile.security')}
      title={t('security.title')}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {tc('close')}
          </Button>
          <Button
            size="sm"
            loading={send.isPending}
            onClick={() =>
              send.mutate(user.email, {
                onSuccess: () => {
                  onClose();
                  toast.show(t('security.sent', { email: user.email }));
                  navigate(paths.resetPassword);
                },
              })
            }
          >
            {t('security.submit')}
          </Button>
        </>
      }
    >
      <div className={styles.form}>
        <p className={styles.text}>{t.rich('security.text', { email: user.email, b: (c) => <b>{c}</b> })}</p>
        {send.isError && <Alert tone="error">{send.error.message}</Alert>}
      </div>
    </Sheet>
  );
}
