import { useCallback, useEffect, useRef, useState } from 'react';

/** Reading line, in px from the top of the viewport (below the fixed header / top bar). */
const LINE = 128;
/** After a click in the table of contents, the clicked entry stays active while the page scrolls to it. */
const CLICK_LOCK_MS = 1000;

/**
 * Scroll spy for a table of contents. An IntersectionObserver watches a 1 px band at the reading line:
 * the section crossing it is the current one (sections must be contiguous). At the very bottom of the
 * page, where the last short sections can never reach the line, the last section becomes current.
 */
export function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState<string>(ids[0] ?? '');
  const lockUntil = useRef(0);
  const key = ids.join('|');

  useEffect(() => {
    const list = key ? key.split('|') : [];
    const first = list[0] ?? '';
    const last = list[list.length - 1] ?? '';
    const els = list.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null);
    if (!els.length || typeof IntersectionObserver === 'undefined') return;

    const crossing = new Set<string>();
    const locked = () => performance.now() < lockUntil.current;

    let io: IntersectionObserver | undefined;
    const observe = () => {
      io?.disconnect();
      crossing.clear();
      const below = Math.max(0, window.innerHeight - LINE - 1);
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) crossing.add(e.target.id);
            else crossing.delete(e.target.id);
          }
          if (locked()) return;
          const first = list.find((id) => crossing.has(id));
          if (first) setActive(first);
        },
        { rootMargin: `-${LINE}px 0px -${below}px 0px` },
      );
      els.forEach((el) => io?.observe(el));
    };
    observe();

    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (locked()) return;
        const doc = document.documentElement;
        if (window.innerHeight + window.scrollY >= doc.scrollHeight - 2) setActive(last);
        // Back at the top (above the first section, which no longer crosses the line): the first one.
        else if (window.scrollY < 4) setActive(first);
      });
    };
    let resizeFrame = 0;
    const onResize = () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(observe);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      io?.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(resizeFrame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [key]);

  /** Marks a section as current right away (TOC click) and holds it while the page scrolls there. */
  const select = useCallback((id: string) => {
    lockUntil.current = performance.now() + CLICK_LOCK_MS;
    setActive(id);
  }, []);

  return { active, select };
}
