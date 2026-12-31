import { describe, expect, it } from 'vitest';
import { maskMailSecrets } from './maskMailSecrets';
import { maskWorkSecrets } from './maskWorkSecrets';

const SIZE = 1_000_000;

const HOSTILE: ReadonlyArray<readonly [string, string]> = [
  ['jwt heads', 'eyJaaaaa-'],
  ['installation token heads', 'ghs_1_eyJaaaaa-'],
  ['project key heads', 'sk-proj-'],
  ['anthropic key heads', 'sk-ant-'],
  ['refresh token heads', 'xoxe-1-'],
  ['secret names', 'A_KEY='],
  ['key block openers', '-----BEGIN PRIVATE KEY-----'],
  ['dotted hosts', 'a.'],
  ['dashed words', 'a-'],
  ['scheme letters', 'a+'],
  ['schemes', 'http://a@'],
  ['url separators', 'https://a.example/&=?#'],
  ['trailing dots', 'https://a.example/x.....'],
  ['code words', 'code 123456 '],
  ['split digits', '123 456 '],
  ['backticks', '`'],
  ['password names', 'password: '],
  ['password blanks', 'password      '],
  ['code groups', 'code AB12-'],
  ['spaced digits', 'pin 1 '],
  ['files with a line', 'a.rs/b.ts:1 '],
  ['folders with a dot', 'ab.cd/'],
  ['line numbers', 'a.b/c.d:1:'],
];

describe.each([
  ['maskMailSecrets', maskMailSecrets],
  ['maskWorkSecrets', maskWorkSecrets],
])('%s on hostile text', (_mask, mask) => {
  it.each(HOSTILE)('finishes on %s', (_name, unit) => {
    const text = unit.repeat(Math.ceil(SIZE / unit.length));
    const startedAt = performance.now();

    mask({ text });

    expect(performance.now() - startedAt).toBeLessThan(2000);
  });

  it('finishes on one megabyte of dots after a link', () => {
    const startedAt = performance.now();

    mask({ text: `https://a.example/x${'.'.repeat(SIZE)}y` });

    expect(performance.now() - startedAt).toBeLessThan(2000);
  });
});
