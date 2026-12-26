import { describe, expect, it } from 'vitest';
import { refusedChoiceOf } from './refusedChoiceOf';

describe('refusedChoiceOf', () => {
  it.each([
    ['none of them', ''],
    ['No one of them.', ''],
    ['Nessuna di queste', ''],
    ['no, nessuno di questi', ''],
    ['None of them, I want you to open the session', 'I want you to open the session'],
    ['noone of them, i want you to open the board', 'i want you to open the board'],
    ['Nessuna, apri la board', 'apri la board'],
  ])('reads "%s" as a refusal and keeps what follows', (text, rest) => {
    expect(refusedChoiceOf({ text })).toEqual({ rest });
  });

  it.each(['no', 'the second one', 'open the none branch', 'nonetheless open it', ''])(
    'leaves "%s" alone',
    (text) => {
      expect(refusedChoiceOf({ text })).toBeNull();
    },
  );
});
