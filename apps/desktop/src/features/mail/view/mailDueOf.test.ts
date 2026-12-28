// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mailDueOf } from './mailDueOf';
import { mailReminderAtOf } from './mailReminderAtOf';

describe('the date a mail asks for', () => {
  it.each([
    'Verify your identity by 3 January.',
    'Verify your identity by January 3, or your apps stop.',
    'Verify your identity by Jan 3.',
    'Verify your identity by Jan. 3.',
    'Due on January 3rd',
    'Verify it no later than January 3',
    'Verify it (deadline January 3rd)',
    'Open until the 3rd of January',
    'Answer before 3 Jan',
    'Due by 03 january 2027',
    'Rispondi entro il 3 gennaio.',
    'Scadenza: 3 gennaio',
  ])('reads "%s" as one date', (text) => {
    expect(mailDueOf({ text })).toBe('3 January');
  });

  it.each([
    ['We decided by May 21st', '21 May'],
    ['Send it by Sept 9', '9 September'],
    ['Send it by tomorrow', 'Tomorrow'],
  ])('reads "%s"', (text, due) => {
    expect(mailDueOf({ text })).toBe(due);
  });

  it.each([
    'It was ready by January 2027.',
    'Checked by Jan 45 times',
    'Written by Mark 3 weeks ago',
    'We start on 3 January',
    'By marching 3 days',
  ])('finds no date in "%s"', (text) => {
    expect(mailDueOf({ text })).toBeNull();
  });

  it('gives a reminder two days before, however the date is written', () => {
    const from = new Date(2026, 11, 28).getTime();
    const due = mailDueOf({ text: 'Verify by January 3rd' });

    expect(mailReminderAtOf({ due, from })).toBe(new Date(2027, 0, 1, 9).getTime());
  });
});
