import { describe, expect, it } from 'vitest';
import { stripControlMarkers } from '../context';
import { parseOutcomeLine, stripOutcomeLine, textAfterOutcomeLine } from './outcome';

const EXAMPLE = '`&lt;&lt;outcome&gt;&gt;one line&lt;&lt;/outcome&gt;&gt;`';

describe('outcome markers inside code', () => {
  it('keeps an escaped inline example through both strips', () => {
    const text = `Format: ${EXAMPLE} at the end.`;
    expect(stripControlMarkers(stripOutcomeLine({ text }))).toBe(text);
  });

  it('keeps a fenced example and still strips the real line', () => {
    const text = 'Use:\n```\n<<outcome>>one line<</outcome>>\n```\n<<outcome>>Done<</outcome>>';
    expect(stripOutcomeLine({ text })).toBe('Use:\n```\n<<outcome>>one line<</outcome>>\n```');
    expect(parseOutcomeLine({ text })).toBe('Done');
  });

  it('does not read an example in code as the outcome', () => {
    expect(parseOutcomeLine({ text: `Format: ${EXAMPLE}` })).toBeNull();
    expect(textAfterOutcomeLine({ text: `Format: ${EXAMPLE}` })).toBeNull();
  });
});
