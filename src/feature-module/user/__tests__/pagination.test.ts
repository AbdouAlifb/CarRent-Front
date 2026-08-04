import {
  RESERVATIONS_PER_PAGE,
  clampPage,
  pageCount,
  pageSlice,
  pageWindow,
} from '../pagination';

const items = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe('pageCount', () => {
  it('counts whole and partial pages', () => {
    expect(pageCount(10)).toBe(1);
    expect(pageCount(11)).toBe(2);
    expect(pageCount(20)).toBe(2);
    expect(pageCount(21)).toBe(3);
  });

  it('never returns 0, so the UI cannot say "page 1 of 0"', () => {
    expect(pageCount(0)).toBe(1);
    expect(pageCount(-5)).toBe(1);
  });
});

describe('clampPage', () => {
  it('holds the page inside the list', () => {
    expect(clampPage(1, 35)).toBe(1);
    expect(clampPage(4, 35)).toBe(4);
    expect(clampPage(99, 35)).toBe(4);
    expect(clampPage(0, 35)).toBe(1);
    expect(clampPage(-3, 35)).toBe(1);
  });

  it('lands on the new last page when the list shrinks', () => {
    // Cancelling the only booking on page 4 must not leave the user staring at an
    // empty page.
    expect(clampPage(4, 21)).toBe(3);
    expect(clampPage(4, 0)).toBe(1);
  });

  it('survives a non-finite page', () => {
    expect(clampPage(NaN, 35)).toBe(1);
    expect(clampPage(Infinity, 35)).toBe(4);
  });
});

describe('pageSlice', () => {
  it('returns the right window', () => {
    const list = items(25);
    expect(pageSlice(list, 1)).toEqual(items(10));
    expect(pageSlice(list, 2)[0]).toBe(11);
    expect(pageSlice(list, 3)).toEqual([21, 22, 23, 24, 25]);
  });

  it('shows everything when there is only one page', () => {
    expect(pageSlice(items(7), 1)).toHaveLength(7);
  });

  it('clamps rather than returning an empty page', () => {
    expect(pageSlice(items(25), 99)).toEqual([21, 22, 23, 24, 25]);
    expect(pageSlice(items(25), 0)).toEqual(items(10));
  });

  it('handles an empty or missing list', () => {
    expect(pageSlice([], 1)).toEqual([]);
    expect(pageSlice(undefined as any, 1)).toEqual([]);
  });

  it('covers the whole list across its pages with no gaps or repeats', () => {
    const list = items(37);
    const seen = Array.from({ length: pageCount(list.length) }, (_, i) =>
      pageSlice(list, i + 1)
    ).flat();
    expect(seen).toEqual(list);
  });

  it('pages at 10 per page', () => {
    expect(RESERVATIONS_PER_PAGE).toBe(10);
  });
});

describe('pageWindow', () => {
  it('lists every page when they all fit', () => {
    expect(pageWindow(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageWindow(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('collapses the far side with an ellipsis', () => {
    expect(pageWindow(1, 20)).toEqual([1, 2, 3, 4, 5, null, 20]);
    expect(pageWindow(20, 20)).toEqual([1, null, 16, 17, 18, 19, 20]);
  });

  it('collapses both sides in the middle', () => {
    expect(pageWindow(10, 20)).toEqual([1, null, 9, 10, 11, null, 20]);
  });

  it('always keeps the first and last page reachable', () => {
    for (let page = 1; page <= 20; page += 1) {
      const tokens = pageWindow(page, 20);
      expect(tokens[0]).toBe(1);
      expect(tokens[tokens.length - 1]).toBe(20);
      expect(tokens).toContain(page);
    }
  });

  it('keeps the button count stable while paging', () => {
    const widths = new Set(
      Array.from({ length: 20 }, (_, i) => pageWindow(i + 1, 20).length)
    );
    expect(widths.size).toBe(1);
  });

  it('handles a single page', () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(1, 0)).toEqual([1]);
  });
});
