import { useLocation, useNavigate } from 'react-router';
import { paths, withRedirect } from '@/app/paths';
import { useToast } from '@/design-system';
import { useFavouriteIds, useSession, useToggleFavourite } from '@/services/queries';

/**
 * Favourite state + toggle for one vehicle or experience id.
 * Guests are sent to sign-in (the current page is the redirect target).
 */
export function useFavouriteToggle(id: string) {
  const { data: ids } = useFavouriteIds();
  const { data: user } = useSession();
  const toggle = useToggleFavourite();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const on = !!ids?.includes(id);
  const flip = () => {
    if (!user) {
      toast.show('Connectez-vous pour enregistrer vos favoris.');
      navigate(withRedirect(paths.login, location.pathname + location.search));
      return;
    }
    toggle.mutate(id, { onSuccess: (nowOn) => toast.show(nowOn ? 'Ajouté aux favoris' : 'Retiré des favoris') });
  };
  return { on, flip };
}
