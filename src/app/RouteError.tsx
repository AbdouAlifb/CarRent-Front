import { isRouteErrorResponse, useRouteError } from 'react-router';
import { ButtonLink, EmptyState } from '@/design-system';

/** Last-resort error screen (a page crashed or its code failed to load). */
export function RouteError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : '';
  if (import.meta.env.DEV && message) console.error(error);
  return (
    <div className="l-wrap" style={{ padding: '120px 0' }}>
      <EmptyState
        icon="alert"
        look="card"
        title="Un problème est survenu"
        actions={
          <>
            <ButtonLink to="/" reloadDocument>
              Retour à l'accueil
            </ButtonLink>
          </>
        }
      >
        Rechargez la page. Si le problème continue, contactez l'assistance.
      </EmptyState>
    </div>
  );
}
