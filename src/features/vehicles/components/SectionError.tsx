import { Button, EmptyState } from '@/design-system';

/** Compact error block for one data section, with a retry. */
export function SectionError({ title, onRetry }: { title: string; onRetry: () => void }) {
  return (
    <EmptyState
      icon="alert"
      title={title}
      compact
      actions={
        <Button size="sm" onClick={onRetry}>
          Réessayer
        </Button>
      }
    >
      Vérifiez votre connexion, puis réessayez.
    </EmptyState>
  );
}
