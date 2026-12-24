import { describe, expect, it } from 'vitest';
import { replyOptionOf } from './replyOptionOf';

const OPTIONS = ['A terminal tab', 'A browser tab'];

describe('a reply to a question', () => {
  it.each([
    ['la seconda', 1],
    ['the second one', 1],
    ['la prima', 0],
    ['2', 1],
    ['a browser tab', 1],
    ['A terminal tab.', 0],
  ])('reads "%s" as option %i', (text, index) => {
    expect(replyOptionOf({ text, options: OPTIONS })).toBe(index);
  });

  it.each(['una scheda di terminale', 'quella del workspace', 'the third one', ''])(
    'leaves "%s" to the model',
    (text) => {
      expect(replyOptionOf({ text, options: OPTIONS })).toBeNull();
    },
  );

  it('picks nothing when no question is open', () => {
    expect(replyOptionOf({ text: 'the second one', options: [] })).toBeNull();
  });
});
