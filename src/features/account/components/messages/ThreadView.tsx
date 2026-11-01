import clsx from 'clsx';
import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon, useToast } from '@/design-system';
import { toISODate, today } from '@/lib/clock';
import { formatDayShort } from '@/lib/format';
import type { Message, Thread } from '@/services/domain';
import { useSendMessage } from '@/services/queries';
import { QUICK_REPLIES } from './quickReplies';
import { ThreadAvatar } from './ThreadAvatar';
import styles from './ThreadView.module.css';

/** How long the typing dots may show while a reply is awaited. */
const TYPING_MAX_MS = 20000;

/** An open conversation: header, bubbles, typing dots, quick replies and the composer. */
export function ThreadView({ thread }: { thread: Thread }) {
  const send = useSendMessage();
  const toast = useToast();
  const [text, setText] = useState('');
  const [awaiting, setAwaiting] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const listRef = useRef<HTMLDivElement>(null);

  // While sending, the message is shown from the mutation variables (no flicker: the mutation
  // stays pending until the thread list has been refetched).
  const sending = send.isPending && send.variables.threadId === thread.id ? send.variables.text : null;
  const last: Message | undefined = thread.messages[thread.messages.length - 1];
  const typing = awaiting && !sending && last?.from === 'me';

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread.messages.length, sending, typing]);

  const sendText = (value: string) => {
    const t = value.trim();
    if (!t) {
      toast.show('Écrivez votre message.');
      return;
    }
    send.mutate(
      { threadId: thread.id, text: t },
      {
        onSuccess: () => {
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

  return (
    <>
      <div className={styles.top}>
        <ThreadAvatar thread={thread} />
        <div className={styles.who}>
          <b>{thread.name}</b>
          <span className="t-small t-muted">{thread.subtitle}</span>
        </div>
      </div>
      <div
        ref={listRef}
        className={styles.bubbles}
        role="log"
        aria-live="polite"
        aria-label={`Conversation avec ${thread.name}`}
      >
        {thread.messages.map((m, i) => {
          const day = m.date ?? todayIso;
          const newDay = i === 0 || day !== (thread.messages[i - 1]?.date ?? todayIso);
          return (
            <Fragment key={m.id}>
              {newDay && <span className={styles.day}>{dayLabel(day)}</span>}
              <Bubble thread={thread} mine={m.from === 'me'} text={m.text} time={m.time} />
            </Fragment>
          );
        })}
        {thread.messages.length === 0 && <span className={styles.day}>Aujourd’hui</span>}
        {sending && <Bubble thread={thread} mine text={sending} time="Envoi…" />}
        {typing && (
          <div className={styles.row}>
            <ThreadAvatar thread={thread} small />
            <span className={styles.typing} role="status" aria-label="En train d’écrire">
              <i />
              <i />
              <i />
            </span>
          </div>
        )}
      </div>
      <div className={styles.quick}>
        {(thread.quickReplies ?? QUICK_REPLIES[thread.kind]).map((q) => (
          <button key={q} type="button" onClick={() => sendText(q)}>
            {q}
          </button>
        ))}
      </div>
      <form className={styles.composer} onSubmit={submit}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Écrire un message…"
          aria-label="Votre message"
          autoComplete="off"
        />
        <button type="submit" className={styles.send} aria-label="Envoyer">
          <Icon name="arrowUp" size={20} strokeWidth={2.4} />
        </button>
      </form>
    </>
  );
}

const todayIso = toISODate(today());
/** «Aujourd’hui», «Hier», else the short date. */
function dayLabel(iso: string): string {
  if (iso === todayIso) return 'Aujourd’hui';
  const y = today();
  y.setDate(y.getDate() - 1);
  return iso === toISODate(y) ? 'Hier' : formatDayShort(iso);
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
