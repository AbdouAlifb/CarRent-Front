import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { Alert, Button, Sheet, useToast } from '@/design-system';
import type { User } from '@/services/domain';
import { useForgotPassword } from '@/services/queries';
import styles from './ProfileSheets.module.css';

/**
 * «Sécurité»: the server e-mails a 6-digit code to the account address (AU-08); the client then chooses the new
 * password on the reset page, which already knows the account (kept by «forgotPassword» for this tab).
 */
export function SecuritySheet({ user, onClose }: { user: User; onClose: () => void }) {
  const send = useForgotPassword();
  const toast = useToast();
  const navigate = useNavigate();
  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      eyebrow="Sécurité"
      title="Changer votre mot de passe"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Fermer
          </Button>
          <Button
            size="sm"
            loading={send.isPending}
            onClick={() =>
              send.mutate(user.email, {
                onSuccess: () => {
                  onClose();
                  toast.show(`Code envoyé à ${user.email}`);
                  navigate(paths.resetPassword);
                },
              })
            }
          >
            Recevoir un code
          </Button>
        </>
      }
    >
      <div className={styles.form}>
        <p className={styles.text}>
          Nous envoyons un code à 6 chiffres à <b>{user.email}</b>. Saisissez-le ensuite avec votre nouveau mot de
          passe.
        </p>
        {send.isError && <Alert tone="error">{send.error.message}</Alert>}
      </div>
    </Sheet>
  );
}
