import { SignInGate } from '@/components/layout/SignInGate';
import { useT } from '@/i18n';
import { messages } from '../../i18n';

/** Signed-out state: favourites need an account. */
export function FavouritesGate() {
  const t = useT(messages);
  return (
    <SignInGate icon="heart" title={t('favourites.gate.title')}>
      {t('favourites.gate.text')}
    </SignInGate>
  );
}
