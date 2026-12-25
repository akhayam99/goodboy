import { describe, expect, it } from 'vitest';
import { controlOf } from '../controlOf';
import { VOICE_RETRY } from './voiceRetry';

const COMMANDS = [VOICE_RETRY];

describe('the retry control', () => {
  it.each(['the same thing', 'The same thing!', 'la stessa cosa', 'try again', 'riprova'])(
    'hears %s as try again',
    (text) => {
      expect(controlOf({ text, commands: COMMANDS })).toEqual({ kind: 'retry', index: null });
    },
  );

  it('leaves a longer sentence that only holds the words to the model', () => {
    expect(controlOf({ text: 'do the same thing on the board', commands: COMMANDS })).toBeNull();
  });
});
