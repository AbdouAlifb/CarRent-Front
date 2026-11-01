import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { useShell } from '@/app/shell/ShellContext';
import { Button, EmptyState, Skeleton } from '@/design-system';
import { useMarkThreadRead, useSession, useThreads } from '@/services/queries';
import { SUPPORT_DRAFT_ID, type Thread } from '@/services/domain';
import { MessagesLayout, NoThreadSelected } from '../components/messages/MessagesLayout';
import { SUPPORT_DRAFT } from '../components/messages/supportDraft';
import { ThreadList } from '../components/messages/ThreadList';
import { ThreadView } from '../components/messages/ThreadView';
import { SignInGate } from '@/components/layout/SignInGate';
import { PageHeader } from '../components/shared/PageHeader';
import styles from './MessagesPage.module.css';

/**
 * «Vos messages» (screen 13). The open conversation lives in `?thread=`; opening one pushes a history
 * entry, so «Retour» (and the browser back) returns to the list on mobile.
 */
export default function MessagesPage() {
  const session = useSession();
  const user = session.data;
  const [params, setParams] = useSearchParams();
  const threadId = params.get('thread');
  const threads = useThreads(!!user);
  // The support draft (after «Nouvelle conversation») is not in the list until its first message.
  const open =
    (user && (threads.data?.find((t) => t.id === threadId) ?? (threadId === SUPPORT_DRAFT_ID ? SUPPORT_DRAFT : null))) ||
    null;

  useShell({ title: open?.name, hideBottomNav: !!open });
  useListUnderDeepLink(threadId, setParams);
  useMarkOpenThreadRead(open);

  return (
    <div className={clsx('l-wrap m-page', open && styles.threadOpen)}>
      <PageHeader lead="Vos" accent="messages" hideOnMobile />
      {session.isPending || (user && threads.isPending) ? (
        <MessagesLayout open={false} list={<ListSkeleton />} pane={<div />} />
      ) : !user ? (
        <SignInGate icon="chat" title="Vos conversations">
          Connectez-vous pour échanger avec le support Cardnd et avec l’agence qui confirme votre réservation.
        </SignInGate>
      ) : threads.isError || !threads.data ? (
        <EmptyState
          icon="alert"
          title="Impossible de charger vos messages"
          actions={
            <Button size="sm" onClick={() => void threads.refetch()}>
              Réessayer
            </Button>
          }
        >
          Vérifiez votre connexion, puis réessayez.
        </EmptyState>
      ) : (
        <MessagesLayout
          open={!!open}
          list={
            <ThreadList
              threads={threads.data}
              selectedId={open?.id ?? null}
              onOpen={(id) => setParams({ thread: id })}
            />
          }
          pane={
            open ? (
              <ThreadView
                key={open.id}
                thread={open}
                onCreated={(id) => setParams({ thread: id }, { replace: true })}
                onNewConversation={() => setParams({ thread: SUPPORT_DRAFT_ID }, { replace: true })}
              />
            ) : (
              <NoThreadSelected />
            )
          }
        />
      )}
    </div>
  );
}

/**
 * Landing directly on a conversation (link, e-mail, reload) leaves no list in the history:
 * insert it under the conversation so that «Retour» goes back to the list.
 */
function useListUnderDeepLink(threadId: string | null, setParams: ReturnType<typeof useSearchParams>[1]) {
  const { key } = useLocation();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || key !== 'default' || !threadId) return;
    done.current = true;
    setParams(new URLSearchParams(), { replace: true });
    setParams({ thread: threadId });
  }, [key, threadId, setParams]);
}

/**
 * Marks the open conversation as read: when it opens with unread messages, and again for each message
 * from the other side that arrives while it is open (live), as the current site does.
 */
function useMarkOpenThreadRead(thread: Thread | null) {
  const { mutate } = useMarkThreadRead();
  const seen = useRef<{ id?: string; last?: string }>({});
  const id = thread?.draft ? undefined : thread?.id;
  const last = thread?.messages[thread.messages.length - 1];
  const lastId = last?.id;
  const fromThem = last?.from === 'them';
  const unread = !!thread?.unread;
  useEffect(() => {
    if (!id || !lastId) return;
    const arrived = seen.current.id === id && seen.current.last !== lastId;
    seen.current = { id, last: lastId };
    if (unread || (arrived && fromThem)) mutate(id);
  }, [id, lastId, fromThem, unread, mutate]);
}

function ListSkeleton() {
  return (
    <div className={styles.skeleton} aria-busy="true" aria-label="Chargement des conversations">
      {[0, 1].map((i) => (
        <div key={i} className={styles.skeletonRow}>
          <Skeleton width={44} height={44} radius={15} />
          <div className={styles.skeletonText}>
            <Skeleton width="55%" height={16} radius={6} />
            <Skeleton width="85%" height={14} radius={6} />
          </div>
        </div>
      ))}
    </div>
  );
}
