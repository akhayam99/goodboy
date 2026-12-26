import { describe, expect, it } from 'vitest';
import { ASSISTANT_NAME as NAME_IN_THE_PROMPT } from '@goodboy/core/voice';
import { ASSISTANT_NAME } from './ASSISTANT_NAME';
import { withoutCallOf } from './withoutCallOf';

describe('a sentence that calls Fido by name', () => {
  it.each([
    ['Fido, apri il calendario', 'apri il calendario'],
    ['Fido apri il calendario', 'apri il calendario'],
    ['fido: open the board', 'open the board'],
    ['Faido, open the board', 'open the board'],
    ['Hey Fido, open the board', 'open the board'],
    ['Ehi, Fido! apri la board', 'apri la board'],
    ['Goodboy, open the board', 'open the board'],
    ['Good boy, open the board', 'open the board'],
    ['hey Goodboy open the board', 'open the board'],
    ['Fido, sì', 'sì'],
  ])('reads %s as %s', (text, rest) => {
    expect(withoutCallOf({ text })).toBe(rest);
  });

  it.each([
    'apri Fido',
    'open the Fido chat',
    'Fido',
    'Hey Fido!',
    'fido.example is down',
    'fidoteca, open it',
    'mi fido di questa PR',
    'Goodboy pull request 318',
    'reload Goodboy',
    'open the calendar',
  ])('leaves %s as it was said', (text) => {
    expect(withoutCallOf({ text })).toBe(text);
  });

  it('is the name the model is told', () => {
    expect(NAME_IN_THE_PROMPT).toBe(ASSISTANT_NAME);
  });
});
