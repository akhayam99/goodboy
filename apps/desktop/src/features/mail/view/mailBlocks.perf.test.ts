// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mailBlocksOf } from './mailBlocksOf';
import { mailEndIndexOf } from './mailEndIndexOf';
import { mailLinkSightOf } from './mailLinkSightOf';
import { mailOpenedLockOf } from './mailOpenedLockOf';
import { mailMessageOf } from './testing/mailMessageOf';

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

  it('judges a whole text before it is drawn in bounded time', () => {
    const texts = [...HOSTILE, 'your code 48 29 13 '.repeat(10_000), 'pin 1 2 3 '.repeat(20_000)];
    const started = performance.now();
    for (const text of texts) {
      mailOpenedLockOf({ message: mailMessageOf(), texts: [text] });
    }

    expect(performance.now() - started).toBeLessThan(4000);
  });

  it('draws a link that wraps a whole mail in bounded time', () => {
    const words = 'one line of words\n'.repeat(10_000);
    const text = `${words}(https://acme.example/x)`;
    const spans = [{ kind: 'link', from: 0, to: words.length, end: text.length } as const];
    const started = performance.now();
    mailBlocksOf({ text, spans, isCut: false });

    expect(performance.now() - started).toBeLessThan(1000);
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
