import { describe, expect, it } from 'vitest';
import { taskBodyOf } from './taskBodyOf';
import { taskEndingOf } from './taskEndingOf';

const LINK = 'https://harborline.slack.com/archives/C0PAYMENTS/p1766999000000100';
const SIGNED = '*Written by Goodboy*';

describe('taskBodyOf', () => {
  it('ends with the link and the attribution, each once', () => {
    const once = taskBodyOf({ text: 'One cent off.\n\n', permalink: LINK, isSigned: true });
    expect(once).toBe(`One cent off.\n\n${LINK}\n\n${SIGNED}`);
    expect(taskBodyOf({ text: once, permalink: LINK, isSigned: true })).toBe(once);
  });

  it('sends the link alone when nothing was written', () => {
    expect(taskBodyOf({ text: '', permalink: LINK, isSigned: false })).toBe(LINK);
  });

  it('draws the lines it adds and nothing the person already wrote', () => {
    expect(taskEndingOf({ text: 'One cent off.', permalink: LINK, isSigned: true })).toEqual([
      LINK,
      SIGNED,
    ]);
    expect(taskEndingOf({ text: `See ${LINK}`, permalink: LINK, isSigned: false })).toEqual([]);
  });
});
