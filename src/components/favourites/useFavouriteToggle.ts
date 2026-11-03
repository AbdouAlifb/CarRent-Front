import { useLocation, useNavigate } from 'react-router';
import { paths, withRedirect } from '@/app/paths';
import { useToast } from '@/design-system';
import { ns, useT } from '@/i18n';
import { useFavouriteIds, useSession, useToggleFavourite } from '@/services/queries';

/**
 * Favourite state + toggle for one vehicle or experience id.
 * Guests are sent to sign-in (the current page is the redirect target).
 */
export function useFavouriteToggle(id: string) {
  const t = useT(ns.components);
  const { data: ids } = useFavouriteIds();
  const { data: user } = useSession();
  const toggle = useToggleFavourite();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const on = !!ids?.includes(id);
  const flip = () => {
    if (!user) {
      toast.show(t('favourite.signIn'));
      navigate(withRedirect(paths.login, location.pathname + location.search));
      return;
    }
    toggle.mutate(id, {
      onSuccess: (nowOn) => toast.show(nowOn ? t('favourite.added') : t('favourite.removed')),
      // The heart goes back to its state (useToggleFavourite): say why instead of failing silently.
      onError: (e) => toast.show(e.message || t('favourite.error')),
    });
  };
  return { on, flip };
}
