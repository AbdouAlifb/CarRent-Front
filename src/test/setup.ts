import '@testing-library/jest-dom/vitest';

// Unit tests run as an automated browser (as Playwright does): the first-visit currency is MAD whatever the time
// zone of the machine running them (Decision 127, `lib/currencyDetect.ts`). Tests of the detection override it.
if (typeof window !== 'undefined')
  Object.defineProperty(window.navigator, 'webdriver', { value: true, configurable: true });
