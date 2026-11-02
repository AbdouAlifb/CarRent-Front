import { Fragment } from 'react';
import type { RichText as RichString } from '../data/types';
import { tokenizeRich } from './richTextTokens';

/** Renders a content string: bold spans, `mailto:` links and external links (new tab). */
export function RichText({ text }: { text: RichString }) {
  return (
    <>
      {tokenizeRich(text).map((t, i) => {
        const node =
          t.kind === 'text' ? (
            t.text
          ) : t.kind === 'email' ? (
            <a href={`mailto:${t.value}`}>{t.value}</a>
          ) : (
            <a href={t.value} target="_blank" rel="noopener noreferrer">
              {t.value}
            </a>
          );
        return <Fragment key={i}>{t.bold ? <strong>{node}</strong> : node}</Fragment>;
      })}
    </>
  );
}
