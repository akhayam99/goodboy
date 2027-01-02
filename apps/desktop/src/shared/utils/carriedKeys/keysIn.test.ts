// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { keys, mark, plain } from './carriedKeys.fixture.json';
import { keysIn } from './keysIn';
import { maskKeyValues } from './maskKeyValues';

type TextParams = { readonly text: string };

const masked = ({ text }: TextParams): string => maskKeyValues({ text, keys: keysIn({ text }) });

describe('keysIn', () => {
  it('has a corpus worth the name', () => {
    expect(new Set(plain).size).toBeGreaterThanOrEqual(200);
    expect(keys.length).toBeGreaterThanOrEqual(40);
  });

  it.each(plain)('leaves as written: %s', (text) => {
    expect(masked({ text })).toBe(text);
  });

  it.each(keys.map((entry) => [entry.name, entry] as const))('hides %s', (_name, entry) => {
    const key = entry.key.replaceAll(mark, '');
    const text = entry.text.replace('%s', () => key);
    expect(masked({ text })).toBe(entry.text.replace('%s', '[redacted]'));
  });

  it('hides every copy of a key, also where nothing labels it', () => {
    const key = ['7f3a', '9b2c1d8e4f60'].join('');
    const text = `api_key: ${key}\nthen call it with ${key}`;
    expect(masked({ text })).toBe('api_key: [redacted]\nthen call it with [redacted]');
  });

  it('leaves the text between a private key with no end and the next one', () => {
    const begin = ['-----BEGIN', 'PRIVATE KEY-----'].join(' ');
    const end = ['-----END', 'PRIVATE KEY-----'].join(' ');
    const text = `${begin}\nMIIEvQ0123\n(the rest is lost)\n${begin}\nMIIEvQ4567\n${end}`;
    expect(masked({ text })).toBe('[redacted]\n(the rest is lost)\n[redacted]');
  });

  it.each(['-----BEGIN PRIVATE KEY-----', 'token', 'token:', 'key**__', 'bearer ', 'key=....!'])(
    'reads a long text made of %s in no time',
    (part) => {
      const startedAt = performance.now();
      keysIn({ text: part.repeat(20_000) });
      expect(performance.now() - startedAt).toBeLessThan(2_000);
    },
  );

  it('keeps all the plain sentences whole in one text', () => {
    const text = plain.join('\n');
    expect(masked({ text })).toBe(text);
  });
});
