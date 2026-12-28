import { describe, expect, it } from 'vitest';
import { cardStayMsOf } from './cardStayMsOf';
import type { CardView } from './cardViewOf';
import { DOWNLOADING_LINE } from './downloadingLine';

const words = (count: number): string => Array.from({ length: count }, () => 'word').join(' ');

describe('how long a card stays', () => {
  it('stays six seconds for a done line', () => {
    expect(
      cardStayMsOf({
        view: { kind: 'done', id: 'turn-one', line: 'Opened the board', canUndo: true },
      }),
    ).toBe(6_000);
  });

  it('stays four seconds for nothing heard', () => {
    expect(
      cardStayMsOf({ view: { kind: 'unheard', id: 'turn-one', line: 'I did not catch that.' } }),
    ).toBe(4_000);
  });

  it('stays six seconds for a short answer', () => {
    expect(cardStayMsOf({ view: { kind: 'answer', id: 'turn-one', markdown: words(12) } })).toBe(
      6_000,
    );
  });

  it('stays the time to read a long answer, words divided by three in seconds', () => {
    expect(cardStayMsOf({ view: { kind: 'answer', id: 'turn-one', markdown: words(30) } })).toBe(
      10_000,
    );
  });

  it('stays twenty seconds at most', () => {
    expect(cardStayMsOf({ view: { kind: 'answer', id: 'turn-one', markdown: words(300) } })).toBe(
      20_000,
    );
  });

  it.each([
    { kind: 'none' },
    { kind: 'listening' },
    { kind: 'live', said: 'merge', pendingWords: '' },
    { kind: 'working', said: 'merge' },
    {
      kind: 'question',
      source: 'plan',
      id: 'turn-one',
      stepIndex: 0,
      sentence: 'Which?',
      options: ['a'],
    },
    { kind: 'confirm', id: 'turn-one', stepIndex: 0, sentence: 'Merge?', verb: 'Merge' },
    { kind: 'failed', id: 'turn-one', reason: 'No mic.', retry: null },
  ] satisfies ReadonlyArray<CardView>)('has no end for the $kind state', (view) => {
    expect(cardStayMsOf({ view })).toBeNull();
  });

  it('keeps a notice with an action, and gives any other one the time to be read', () => {
    const notice = { kind: 'notice', id: 'one', action: null } as const;

    expect(
      cardStayMsOf({ view: { ...notice, line: words(6), action: 'openSettings' } }),
    ).toBeNull();
    expect(cardStayMsOf({ view: { ...notice, line: words(6) } })).toBe(6_000);
    expect(cardStayMsOf({ view: { ...notice, line: words(24) } })).toBe(8_000);
  });

  it('leaves the time to read the note about a call too', () => {
    const view = { kind: 'answer', id: 'turn-one', markdown: words(12) } as const;

    expect(cardStayMsOf({ view, note: words(24) })).toBe(14_000);
  });

  it('keeps the line of a speech model on its way', () => {
    expect(
      cardStayMsOf({
        view: { kind: 'notice', id: 'downloading', line: DOWNLOADING_LINE, action: null },
      }),
    ).toBeNull();
  });
});
