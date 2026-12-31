import { expect, it } from 'vitest';
import { lookNoteOf } from './lookNoteOf';

const ACCOUNT = {
  happens: 'A refund loses a cent.',
  expected: '',
  when: '',
  repeat: '',
  names: [],
};

it.each([
  [null, true, 'Reading the thread, then your code. It can take a few minutes.'],
  [null, false, 'Reading the thread. Then it waits for your press.'],
  [ACCOUNT, true, 'Reading your code. It can take a few minutes.'],
  [ACCOUNT, false, 'Reading your code. It can take a few minutes.'],
])('says what a look does next, %#', (account, isPublic, note) => {
  expect(lookNoteOf({ account, isPublic })).toBe(note);
});
