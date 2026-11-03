import clsx from 'clsx';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useFormat, type Format } from '@/app/state/preferences';
import { Button, Icon, useToast } from '@/design-system';
import { ns, useT } from '@/i18n';
import { toISODate, today } from '@/lib/clock';
import type { Message, Thread } from '@/services/domain';
import { useOlderMessages, useRateThread, useSendMessage } from '@/services/queries';
import { chatLiveAvailable, notifyTyping, useThreadTyping } from '@/services/realtime/useChatLive';
import { messages as catalogue, type AccountT } from '../../i18n';
import { QUICK_REPLIES } from './quickReplies';
import { ThreadAvatar } from './ThreadAvatar';
import styles from './ThreadView.module.css';

/** How long the demo's typing dots may show while a reply is awaited (no live connection). */
const TYPING_MAX_MS = 20000;

interface ThreadViewProps {
  thread: Thread;
  /** The first message created the support conversation: open it under its real id. */
  onCreated?: (threadId: string) => void;
  /** «Nouvelle conversation» after a resolved support thread. */
  onNewConversation?: () => void;
}

/**
 * An open conversation: header, bubbles («Messages précédents» by 50), typing dots, the bot's choices
 * (or the page's suggestions), and the composer — or, once support resolved it, the rating and
 * «Nouvelle conversation»; a closed agency thread is read-only (P8).
 */
export function ThreadView({ thread, onCreated, onNewConversation }: ThreadViewProps) {
  const t = useT(catalogue);
  const f = useFormat();
  const send = useSendMessage();
  const older = useOlderMessages();
  const toast = useToast();
  const [text, setText] = useState('');
  const [awaiting, setAwaiting] = useState(false);
  const [earlier, setEarlier] = useState<{ messages: Message[]; hasMore: boolean } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const listRef = useRef<HTMLDivElement>(null);
  const keepScroll = useRef<number | null>(null);
  const liveTyping = useThreadTyping(thread.id);

  const messages = earlier ? [...earlier.messages, ...thread.messages] : thread.messages;
  const hasMore = earlier ? earlier.hasMore : !!thread.hasMore;
  const last: Message | undefined = messages[messages.length - 1];
  // While sending, the message is shown from the mutation variables (no flicker: the mutation
  // stays pending until the thread list has been refetched); the live echo can arrive first.
  const pendingText = send.isPending && send.variables.threadId === thread.id ? send.variables.text : null;
  const sending = pendingText && !(last?.from === 'me' && last.text === pendingText) ? pendingText : null;
  const typing = chatLiveAvailable ? liveTyping && !sending : awaiting && !sending && last?.from === 'me';
  const state = thread.state ?? 'open';

  useEffect(() => () => window.clearTimeout(timer.current), []);
  // New messages scroll to the bottom; loading older ones keeps the reading position.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (keepScroll.current !== null) {
      el.scrollTop = el.scrollHeight - keepScroll.current;
      keepScroll.current = null;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [last?.id, messages.length, sending, typing]);

  const sendText = (value: string) => {
    const text = value.trim();
    if (!text) {
      toast.show(t('thread.empty'));
      return;
    }
    notifyTyping(thread.id, true);
    send.mutate(
      { threadId: thread.id, text },
      {
        onSuccess: (m) => {
          if (m.threadId && m.threadId !== thread.id) onCreated?.(m.threadId);
          setAwaiting(true);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setAwaiting(false), TYPING_MAX_MS);
        },
        onError: (e) => toast.show(e.message),
      },
    );
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    sendText(text);
    if (text.trim()) setText('');
  };

  const loadOlder = () => {
    const first = messages[0];
    if (!first) return;
    keepScroll.current = listRef.current ? listRef.current.scrollHeight - listRef.current.scrollTop : null;
    older.mutate(
      { threadId: thread.id, beforeId: first.id },
      {
        onSuccess: (page) =>
          setEarlier((prev) => ({ messages: [...page.messages, ...(prev?.messages ?? [])], hasMore: page.hasMore })),
        onError: (e) => {
          keepScroll.current = null;
          toast.show(e.message);
        },
      },
    );
  };

  const subtitle =
    state === 'closed' ? t('thread.closed') : state === 'resolved' ? t('thread.resolved') : thread.subtitle;
  // The bot's pending choices (P8, the server's words); the page's suggestions on an open thread; nothing once closed.
  const choices =
    state === 'bot'
      ? (thread.quickReplies ?? [])
      : state === 'open'
        ? QUICK_REPLIES[thread.kind].map((key) => t(key))
        : [];

  return (
    <>
      <div className={styles.top}>
        <ThreadAvatar thread={thread} />
        <div className={styles.who}>
          <b>{thread.name}</b>
          <span className="t-small t-muted">{subtitle}</span>
        </div>
      </div>
      <div
        ref={listRef}
        className={styles.bubbles}
        role="log"
        aria-live="polite"
        aria-label={t('thread.label', { name: thread.name })}
      >
        {hasMore && (
          <button type="button" className={styles.older} onClick={loadOlder} disabled={older.isPending}>
            {older.isPending ? t('thread.loading') : t('thread.older')}
          </button>
        )}
        {messages.map((m, i) => {
          const day = m.date ?? todayIso;
          const newDay = i === 0 || day !== (messages[i - 1]?.date ?? todayIso);
          return (
            <Fragment key={m.id}>
              {newDay && <span className={styles.day}>{dayLabel(day, f, t)}</span>}
              <Bubble thread={thread} mine={m.from === 'me'} text={m.text} time={m.time} />
            </Fragment>
          );
        })}
        {messages.length === 0 && <span className={styles.day}>{t('thread.today')}</span>}
        {sending && <Bubble thread={thread} mine text={sending} time={t('thread.sending')} />}
        {typing && (
          <div className={styles.row}>
            <ThreadAvatar thread={thread} small />
            <span className={styles.typing} role="status" aria-label={t('thread.typing')}>
              <i />
              <i />
              <i />
            </span>
          </div>
        )}
      </div>
      {state === 'bot' && thread.ratingPrompt ? (
        <StarChoice
          label={t('thread.yourRating')}
          disabled={!!sending}
          onPick={(n) => sendText(String(n))}
          className={styles.quickStars}
        />
      ) : (
        choices.length > 0 && (
          <div className={styles.quick}>
            {choices.map((q) => (
              <button key={q} type="button" disabled={!!sending} onClick={() => sendText(q)}>
                {q}
              </button>
            ))}
          </div>
        )
      )}
      {state === 'resolved' ? (
        <Resolved thread={thread} onNewConversation={onNewConversation} />
      ) : state === 'closed' ? (
        <p className={styles.locked}>{t('thread.locked')}</p>
      ) : (
        <form className={styles.composer} onSubmit={submit}>
          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (e.target.value.trim()) notifyTyping(thread.id);
            }}
            placeholder={t('thread.placeholder')}
            aria-label={t('thread.field')}
            autoComplete="off"
          />
          <button type="submit" className={styles.send} aria-label={t('thread.send')}>
            <Icon name="arrowUp" size={20} strokeWidth={2.4} />
          </button>
        </form>
      )}
    </>
  );
}

/** Resolved support thread: «Comment évaluez-vous cette assistance ?», then «Nouvelle conversation». */
function Resolved({ thread, onNewConversation }: { thread: Thread; onNewConversation?: () => void }) {
  const t = useT(catalogue);
  const rate = useRateThread();
  const toast = useToast();
  const thanked = rate.isSuccess;
  return (
    <div className={styles.resolved}>
      {!thread.rated && !thanked ? (
        <>
          <b>{t('thread.rate')}</b>
          <StarChoice
            label={t('thread.yourRating')}
            disabled={rate.isPending}
            onPick={(rating) =>
              rate.mutate({ threadId: thread.id, rating }, { onError: (e) => toast.show(e.message) })
            }
          />
          <button type="button" className={styles.linkBtn} onClick={onNewConversation}>
            {t('thread.new')}
          </button>
        </>
      ) : (
        <>
          {thanked && <b className={styles.thanks}>{t('thread.rated')}</b>}
          <span className="t-small t-muted">{t('thread.isResolved')}</span>
          <Button size="sm" onClick={onNewConversation}>
            {t('thread.new')}
          </Button>
        </>
      )}
    </div>
  );
}

/** Five stars, each a button «N sur 5» (the support rating, in the bot flow and once resolved). */
function StarChoice({
  label,
  disabled,
  onPick,
  className,
}: {
  label: string;
  disabled?: boolean;
  onPick: (n: number) => void;
  className?: string;
}) {
  const tc = useT(ns.common);
  const [hover, setHover] = useState(0);
  return (
    <div className={clsx(styles.stars, className)} role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          aria-label={tc('stars.option', { value: n })}
          className={clsx(n <= hover && styles.starOn)}
          onMouseEnter={() => setHover(n)}
          onMouseLeave={() => setHover(0)}
          onClick={() => onPick(n)}
        >
          <Icon name="star" size={22} strokeWidth={1.9} />
        </button>
      ))}
    </div>
  );
}

const todayIso = toISODate(today());
/** «Aujourd’hui», «Hier», else the short date (in the current language). */
function dayLabel(iso: string, f: Format, t: AccountT): string {
  if (iso === todayIso) return t('thread.today');
  const y = today();
  y.setDate(y.getDate() - 1);
  return iso === toISODate(y) ? t('thread.yesterday') : f.dayShort(iso);
}

function Bubble({ thread, mine, text, time }: { thread: Thread; mine: boolean; text: string; time: string }) {
  return (
    <div className={clsx(styles.row, mine && styles.rowMine)}>
      {!mine && <ThreadAvatar thread={thread} small />}
      <div className={clsx(styles.bubble, mine && styles.mine)}>
        {text}
        <small>{time}</small>
      </div>
    </div>
  );
}
