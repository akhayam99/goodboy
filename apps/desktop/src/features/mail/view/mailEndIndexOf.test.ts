import { describe, expect, it } from 'vitest';
import { mailBlocksOf } from './mailBlocksOf';
import { mailEndIndexOf } from './mailEndIndexOf';

type Params = {
  readonly parts: ReadonlyArray<string>;
  readonly isAutomatic?: boolean;
};

const endOf = ({ parts, isAutomatic = true }: Params) =>
  mailEndIndexOf({
    blocks: mailBlocksOf({ text: parts.join('\n\n'), spans: null, isCut: false }),
    isAutomatic,
  });

describe('mailEndIndexOf', () => {
  it('starts at the first sure line of the end', () => {
    const parts = [
      'Your parcel is on its way.',
      'It arrives on Friday.',
      'You received this mail because you ordered from Northwind.',
      'Northwind, 12 Harbor Road',
      'Unsubscribe',
    ];
    expect(endOf({ parts })).toBe(2);
  });

  it('knows a copyright line in any mail', () => {
    const parts = ['Hello', '\u00A9 2026 Northwind. All rights reserved.', 'Northwind'];
    expect(endOf({ parts, isAutomatic: false })).toBe(1);
  });

  it('keeps the question of a person who writes about leaving a list', () => {
    const parts = ['Hi Robin,', 'Can you unsubscribe me from the weekly notes?', 'Nora'];
    expect(endOf({ parts, isAutomatic: false })).toBeNull();
  });

  it.each([
    'Can you add \u00A9 2027 Acme to the export?',
    'Please write (c) 2027 Acme under the table.',
    'Can you remove "all rights reserved" from the export?',
  ])('keeps the request %s', (request) => {
    const parts = ['Hi Robin', request, 'Please reply by Friday'];
    expect(endOf({ parts, isAutomatic: false })).toBeNull();
    expect(endOf({ parts })).toBeNull();
  });

  it.each([
    'Copyright \u00A9 2026 Northwind',
    '(c) 2026 Northwind',
    'Northwind Ltd. All rights reserved.',
    'Northwind 2026, tutti i diritti riservati',
  ])('knows the end line %s', (line) => {
    expect(endOf({ parts: ['Hello', line], isAutomatic: false })).toBe(1);
  });

  it('stays open when text of the mail follows, or when nothing comes before', () => {
    const long = 'The new plan starts in January and we want to hear from you. '.repeat(4);
    expect(endOf({ parts: ['Hello', 'Unsubscribe', long] })).toBeNull();
    expect(endOf({ parts: ['Unsubscribe'] })).toBeNull();
    expect(endOf({ parts: ['Hello', 'Privacy policy'] })).toBeNull();
  });
});
