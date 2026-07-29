// Loaded automatically by CRA before every test file.
import '@testing-library/jest-dom';

// jsdom implements no `matchMedia`. react-slick pulls in enquire.js at import time,
// which dereferences it immediately — so any test that (even transitively) imports a
// listings page or the router graph blows up before a single assertion runs.
// Defining it here rather than per-test keeps that a one-time cost.
if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => { /* deprecated API, kept for enquire.js */ },
      removeListener: () => { /* deprecated API, kept for enquire.js */ },
      addEventListener: () => { /* noop */ },
      removeEventListener: () => { /* noop */ },
      dispatchEvent: () => false,
    }),
  });
}
