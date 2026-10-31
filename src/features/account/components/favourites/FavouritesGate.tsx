import { SignInGate } from '@/components/layout/SignInGate';

/** Signed-out state: favourites need an account. */
export function FavouritesGate() {
  return (
    <SignInGate icon="heart" title="Gardez vos coups de cœur">
      Connectez-vous pour enregistrer des véhicules et les retrouver sur tous vos appareils.
    </SignInGate>
  );
}
