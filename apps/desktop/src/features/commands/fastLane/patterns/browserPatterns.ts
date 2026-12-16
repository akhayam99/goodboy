import type { FastEntry } from '../fastTypes';

export const BROWSER_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'browser.pin',
    fixed: { mode: 'pin' },
    phrases: {
      it: ['fissa la scheda del browser'],
      en: ['pin the browser tab'],
    },
  },
  {
    commandId: 'browser.pin',
    fixed: { mode: 'unpin' },
    phrases: {
      it: ['togli il pin alla scheda del browser'],
      en: ['unpin the browser tab'],
    },
  },
];
