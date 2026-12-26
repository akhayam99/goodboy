// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { homeSentenceOf } from './homeSentenceOf';

type Params = Partial<Parameters<typeof homeSentenceOf>[0]>;

const said = (params: Params): string =>
  homeSentenceOf({
    waitingCount: 0,
    readyCount: 0,
    workingCount: 0,
    outUntil: null,
    isOut: false,
    isKnown: true,
    hasSessions: true,
    ...params,
  })
    .map((part) => part.text)
    .join('');

describe('homeSentenceOf', () => {
  it.each([
    [{ waitingCount: 1 }, 'One thing waits for you.'],
    [{ waitingCount: 3, workingCount: 1 }, 'Three things wait for you, one session is at work.'],
    [{ waitingCount: 12, workingCount: 2 }, '12 things wait for you, two sessions are at work.'],
    [{}, 'Nothing needs you now.'],
    [{ workingCount: 2 }, 'Nothing needs you now, two sessions are at work.'],
    [{ readyCount: 1 }, 'One pull request is ready to merge.'],
    [
      { readyCount: 2, workingCount: 1 },
      'Two pull requests are ready to merge, one session is at work.',
    ],
    [{ hasSessions: false }, 'What should get done first?'],
    [{ isOut: true, outUntil: '21:00' }, 'No agent can work until 21:00.'],
    [{ isOut: true, waitingCount: 2 }, 'No agent can work now. Two things wait for you.'],
  ])('says %j as a full sentence', (params, sentence) => {
    expect(said(params)).toBe(sentence);
  });

  it('never says that nothing waits while a read failed', () => {
    expect(said({ isKnown: false })).toBe('Home.');
    expect(said({ isKnown: false, workingCount: 1 })).toBe('One session is at work.');
    expect(said({ isKnown: false, waitingCount: 1 })).toBe('One thing waits for you.');
  });

  it('never says a zero', () => {
    for (const waitingCount of [0, 1, 4]) {
      for (const workingCount of [0, 1, 4]) {
        expect(said({ waitingCount, workingCount })).not.toMatch(/\b(0|zero)\b/i);
      }
    }
  });
});
