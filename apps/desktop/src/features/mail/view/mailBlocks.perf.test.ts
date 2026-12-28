// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mailBlocksOf } from './mailBlocksOf';
import { mailEndIndexOf } from './mailEndIndexOf';
import { mailLinkSightOf } from './mailLinkSightOf';

const HOSTILE = [
  '('.repeat(200_000),
  '- '.repeat(100_000),
  'a (https://acme.example/x)\n'.repeat(6_000),
  `${' '.repeat(200_000)}x`,
  '=-'.repeat(100_000),
  `${'a'.repeat(200_000)} b`,
  `https://${'a.'.repeat(100_000)}`,
];

describe('mail text on hostile input', () => {
  it('makes blocks and finds the footer in bounded time', () => {
    const started = performance.now();
    for (const text of HOSTILE) {
      const blocks = mailBlocksOf({ text, spans: null, isCut: false });
      mailEndIndexOf({ blocks, isAutomatic: true });
    }

    expect(performance.now() - started).toBeLessThan(4000);
  });

  it('judges a link in bounded time', () => {
    const started = performance.now();
    for (const words of HOSTILE) {
      const link = { address: 'https://acme.example/a', words };
      mailLinkSightOf({ link, sender: { domain: 'northwind.example', isTrusted: true } });
    }

    expect(performance.now() - started).toBeLessThan(1500);
  });
});
