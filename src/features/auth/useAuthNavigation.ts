import { useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { useToast } from '@/design-system';

/** Only in-app paths are followed after sign-in (no open redirect). */
export function safeRedirect(value: string | null): string | null {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : null;
}

/**
 * The `?redirect=` target, links between the auth pages that keep it, and `finish(message)`:
 * a toast, then back to where the user was (default: home).
 */
export function useAuthNavigation() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const redirect = safeRedirect(params.get('redirect'));

  /** `/authentication/register?step=options&redirect=…` */
  const link = useCallback(
    (path: string, extra: Record<string, string> = {}) => {
      const p = new URLSearchParams(extra);
      if (redirect) p.set('redirect', redirect);
      const q = p.toString();
      return q ? `${path}?${q}` : path;
    },
    [redirect],
  );

  const finish = useCallback(
    (message: string) => {
      toast.show(message);
      navigate(redirect ?? paths.home, { replace: true });
    },
    [toast, navigate, redirect],
  );

  return { redirect, link, finish };
}
