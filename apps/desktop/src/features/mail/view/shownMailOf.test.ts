import type { MailWhole } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { shownMailOf } from './shownMailOf';
import { mailMessageOf } from './testing/mailMessageOf';

const LISTED = mailMessageOf({ text: 'The start of', isTextCut: true });

const wholeOf = (rest: Partial<MailWhole> = {}): MailWhole => ({
  text: {
    text: 'The plain part, with a line the page never draws.',
    spans: null,
    isTextCut: false,
  },
  formatted: { text: 'The part you see.', spans: [], isTextCut: false },
  undrawn: null,
  linkHosts: ['northwind.example'],
  ...rest,
});

describe('shownMailOf', () => {
  it('gives the text the person sees, with the hosts of its links', () => {
    expect(shownMailOf({ message: LISTED, whole: wholeOf() })).toMatchObject({
      id: LISTED.id,
      text: 'The part you see.',
      isTextCut: false,
      linkHosts: ['northwind.example'],
    });
  });

  it('falls back to the plain part when nothing is drawn from the formatted one', () => {
    const blank = { text: ' \n', spans: [], isTextCut: false };

    expect(shownMailOf({ message: LISTED, whole: wholeOf({ formatted: blank }) }).text).toMatch(
      /^The plain part/,
    );
    expect(shownMailOf({ message: LISTED, whole: wholeOf({ formatted: null }) }).text).toMatch(
      /^The plain part/,
    );
  });

  it('keeps the listed text when the mail was not read whole', () => {
    expect(shownMailOf({ message: LISTED, whole: null })).toBe(LISTED);
  });
});
