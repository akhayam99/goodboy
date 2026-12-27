import { describe, expect, it } from 'vitest';
import { noteFullOf } from './noteFullOf';
import { noteTitleOf } from './noteTitleOf';
import { noteWordsOf } from './noteWordsOf';

describe('the words of a note', () => {
  it('keeps the first line as the title and every other line as it was written', () => {
    const full = 'Ideas for the empty state\n\n  one sentence\n\ttabbed\nlast';

    expect(noteWordsOf({ full })).toEqual({
      text: 'Ideas for the empty state',
      body: '\n  one sentence\n\ttabbed\nlast',
    });
    expect(noteFullOf({ words: noteWordsOf({ full }) })).toBe(full);
  });

  it('takes the first line with words when the text starts with empty lines', () => {
    expect(noteWordsOf({ full: '\n  \nTitle\nbody\n\n' })).toEqual({ text: 'Title', body: 'body' });
  });

  it('is empty for spaces and empty lines', () => {
    expect(noteWordsOf({ full: '  \n \n' }).text).toBe('');
  });

  it('reads the lines of a Windows paste', () => {
    expect(noteWordsOf({ full: 'a\r\nb\r\nc' })).toEqual({ text: 'a', body: 'b\nc' });
  });

  it('shows the first line of an old note that kept its lines in one text', () => {
    expect(noteTitleOf({ words: { text: 'First line\nsecond' } })).toBe('First line');
  });

  it('gives a paste of 5,000 characters back letter by letter', () => {
    const full = `Title\n${'abcdefghi '.repeat(500)}end`;

    expect(noteFullOf({ words: noteWordsOf({ full }) })).toBe(full);
  });
});
