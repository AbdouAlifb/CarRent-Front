import { Button, EmptyState } from '@/design-system';
import { ns, useT } from '@/i18n';
import { messages } from '../i18n';

/** Compact error block for one data section, with a retry. */
export function SectionError({ title, onRetry }: { title: string; onRetry: () => void }) {
  const t = useT(messages);
  const tc = useT(ns.common);
  return (
    <EmptyState
      icon="alert"
      title={title}
      compact
      actions={
        <Button size="sm" onClick={onRetry}>
          {tc('retry')}
        </Button>
      }
    >
      {t('checkConnection')}
    </EmptyState>
  );
}
