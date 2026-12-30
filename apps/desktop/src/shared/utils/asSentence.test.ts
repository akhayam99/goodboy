import { describe, expect, it } from 'vitest';
import { asSentence } from './asSentence';

describe('asSentence', () => {
  it('ends a text with a full stop only when it has no end of its own', () => {
    expect(asSentence({ text: 'no model is set' })).toBe('no model is set.');
    expect(asSentence({ text: ' No model is set.\n' })).toBe('No model is set.');
    expect(asSentence({ text: 'Signed in?' })).toBe('Signed in?');
    expect(asSentence({ text: 'Stopped!' })).toBe('Stopped!');
    expect(asSentence({ text: 'Waiting…' })).toBe('Waiting…');
  });
});
