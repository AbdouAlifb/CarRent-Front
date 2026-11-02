import clsx from 'clsx';
import { Fragment } from 'react';
import { Icon } from '@/design-system';
import type { LegalBlock } from '../data/types';
import { RichText } from './RichText';
import styles from './LegalPage.module.css';

type HeadingLevel = 3 | 4 | 5;

/** The blocks of a legal section (paragraphs, lists, tables, notes, sub-sections), in reading order. */
export function LegalBlocks({ blocks, level }: { blocks: readonly LegalBlock[]; level: HeadingLevel }) {
  return (
    <>
      {blocks.map((b, i) => (
        <Block key={i} block={b} level={level} />
      ))}
    </>
  );
}

function Block({ block: b, level }: { block: LegalBlock; level: HeadingLevel }) {
  switch (b.type) {
    case 'p':
      return (
        <p className={styles.p}>
          <RichText text={b.text} />
        </p>
      );
    case 'intro':
      return (
        <p className={clsx(styles.p, styles.intro)}>
          <RichText text={b.text} />
        </p>
      );
    case 'list':
      return (
        <ul className={styles.list}>
          {b.items.map((item, i) => (
            <li key={i}>
              <RichText text={item} />
            </li>
          ))}
        </ul>
      );
    case 'callout':
      return (
        <div className={clsx(styles.callout, b.alert && styles.calloutAlert)}>
          {b.alert && <Icon name="alert" size={18} strokeWidth={2.1} className={styles.calloutIcon} />}
          <p>
            <RichText text={b.text} />
          </p>
        </div>
      );
    case 'pending':
      return (
        <div className={styles.pending}>
          <Icon name="clock" size={17} strokeWidth={2} className={styles.pendingIcon} />
          <p>
            <RichText text={b.text} />
          </p>
        </div>
      );
    case 'table':
      return (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                {b.head.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c}>
                      <RichText text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'example':
      return (
        <div className={styles.example}>
          <span className={styles.exampleLabel}>{b.label}</span>
          <p>
            {b.lines.map((line, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                <RichText text={line} />
              </Fragment>
            ))}
          </p>
        </div>
      );
    case 'link':
      return (
        <a className={styles.extLink} href={b.href} target="_blank" rel="noopener noreferrer">
          <Icon name="arrowRight" size={15} strokeWidth={2.2} />
          {b.label}
        </a>
      );
    case 'sub': {
      const H = `h${level}` as const;
      return (
        <div className={styles.sub}>
          <H className={styles.subTitle}>{b.title}</H>
          <LegalBlocks blocks={b.blocks} level={Math.min(5, level + 1) as HeadingLevel} />
        </div>
      );
    }
  }
}
