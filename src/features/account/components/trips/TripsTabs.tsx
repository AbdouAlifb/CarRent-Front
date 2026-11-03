import clsx from 'clsx';
import { useRef, type KeyboardEvent } from 'react';
import { useT } from '@/i18n';
import { messages } from '../../i18n';
import { panelId, tabId, type TripsTab } from './tripsTab';
import styles from './TripsTabs.module.css';

interface TripsTabsProps {
  value: TripsTab;
  onChange: (tab: TripsTab) => void;
  /** Shown as «À venir · 1»; omitted while unknown or zero. */
  upcoming?: number;
  carts?: number;
}

const withCount = (label: string, n?: number) => (n ? `${label} · ${n}` : label);

/** The three trip lists as a tablist styled like `.seg` (arrow keys, Home and End move between tabs). */
export function TripsTabs({ value, onChange, upcoming, carts }: TripsTabsProps) {
  const t = useT(messages);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const tabs: { id: TripsTab; label: string }[] = [
    { id: 'up', label: withCount(t('tabs.up'), upcoming) },
    { id: 'done', label: t('tabs.done') },
    { id: 'cart', label: withCount(t('tabs.cart'), carts) },
  ];

  const onKey = (e: KeyboardEvent, index: number) => {
    const last = tabs.length - 1;
    const next =
      e.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : e.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : -1;
    const tab = tabs[next];
    if (!tab) return;
    e.preventDefault();
    onChange(tab.id);
    refs.current[next]?.focus();
  };

  return (
    <div role="tablist" aria-label={t('tabs.label')} className={styles.tabs}>
      {tabs.map((tab, i) => {
        const on = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={tabId(tab.id)}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={panelId(tab.id)}
            tabIndex={on ? 0 : -1}
            className={clsx(styles.tab, on && styles.on)}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
