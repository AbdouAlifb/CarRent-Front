import { describe, expect, it } from 'vitest';
import { shellParts, type ShellHandle } from './shellConfig';

const base: ShellHandle = { universe: 'veh', center: 'none', top: { kind: 'inner' } };

describe('shellParts', () => {
  it('shows the storefront chrome by default', () => {
    expect(shellParts(base)).toEqual({ chrome: true, footer: true, bottomNav: true });
  });

  it('honours footer, bottomNav and the page override', () => {
    expect(shellParts({ ...base, footer: false })).toEqual({ chrome: true, footer: false, bottomNav: true });
    expect(shellParts({ ...base, bottomNav: false })).toEqual({ chrome: true, footer: true, bottomNav: false });
    expect(shellParts(base, true)).toEqual({ chrome: true, footer: true, bottomNav: false });
  });

  it('a standalone page (chrome: false) shows no footer and no bottom bar (m22)', () => {
    expect(shellParts({ ...base, chrome: false, footer: true, bottomNav: true })).toEqual({ chrome: false, footer: false, bottomNav: false });
  });
});
