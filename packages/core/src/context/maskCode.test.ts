import { describe, expect, it } from 'vitest';
import { stripControlMarkers } from './marker-parsing';
import { withCodeMasked } from './withCodeMasked';

type TextParams = {
  readonly text: string;
};

const identity = ({ text }: TextParams): string => text;

describe('code masking keeps examples visible', () => {
  it('keeps a double-backtick span that holds a block', () => {
    const text = 'Write ``<<outcome>>one line<</outcome>>`` last.';
    expect(stripControlMarkers(text)).toBe(text);
  });

  it('keeps a tilde fence that holds a block', () => {
    const text = 'Example:\n~~~\n<<outcome>>one line<</outcome>>\n~~~\nDone.';
    expect(stripControlMarkers(text)).toBe(text);
  });

  it('keeps a longer fence that holds a shorter one', () => {
    const text = '````\n```\n<<outcome>>one<</outcome>>\n```\n````\nafter';
    expect(stripControlMarkers(text)).toBe(text);
  });

  it('still strips a real block next to a span', () => {
    expect(stripControlMarkers('`a` <<outcome>>x<</outcome>> b')).toBe('`a`  b');
  });

  it('restores the masked text unchanged', () => {
    const text = '``a`b`` and ~~~\nx\n~~~ and `c`';
    expect(withCodeMasked({ text, apply: identity })).toBe(text);
  });

  it('leaves an unmatched backtick run as prose', () => {
    const text = 'a ``b` <<outcome>>x<</outcome>>';
    expect(stripControlMarkers(text)).toBe('a ``b`');
  });
});
