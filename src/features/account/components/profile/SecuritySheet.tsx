import { Alert, Button, Sheet, useToast } from '@/design-system';
import type { User } from '@/services/domain';
import { useForgotPassword } from '@/services/queries';
import styles from './ProfileSheets.module.css';

/** «Sécurité»: sends a password-reset link to the account e-mail. */
export function SecuritySheet({ user, onClose }: { user: User; onClose: () => void }) {
  const send = useForgotPassword();
  const toast = useToast();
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
                  toast.show(`Lien envoyé à ${user.email}`);
                },
              })
            }
          >
            Envoyer le lien
          </Button>
        </>
      }
    >
      <div className={styles.form}>
        <p className={styles.text}>
          Nous envoyons un lien de réinitialisation à <b>{user.email}</b>. Il vous permet de choisir un nouveau mot de
          passe.
        </p>
        {send.isError && <Alert tone="error">{send.error.message}</Alert>}
      </div>
    </Sheet>
  );
}
