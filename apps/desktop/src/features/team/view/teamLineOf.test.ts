// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { teamFaceOf } from './teamFaceOf';
import { teamLineOf } from './teamLineOf';
import type { TeamWords } from './teamWordsTypes';

const words: TeamWords = {
  people: new Map([['UADA', { name: 'Ada', avatarUrl: null }]]),
  userNames: new Map([['UADA', 'Ada']]),
  channelNames: new Map([['C1', 'payments-api']]),
  channelWith: new Map(),
  emoji: new Map(),
};

describe('the words of a row', () => {
  it('turns ids into names', () => {
    expect(teamLineOf({ text: '<@UADA> see <#C1>', fileNames: [], words })).toBe(
      '@Ada see #payments-api',
    );
  });

  it('names the files of a message with no words, and never leaves a row empty', () => {
    expect(teamLineOf({ text: '', fileNames: ['a.pdf', 'b.png'], words })).toBe('a.pdf, b.png');
    expect(teamLineOf({ text: ' ', fileNames: [], words })).toBe('A message with no text');
  });

  it('never shows the id of someone it does not know', () => {
    const unknown = { userId: 'UNEW', robotName: null, isRobot: false };
    expect(teamFaceOf({ person: unknown, words }).name).toBe('Someone');
    expect(teamFaceOf({ person: { ...unknown, isRobot: true }, words }).name).toBe('An app');
    expect(teamFaceOf({ person: { ...unknown, userId: 'UADA' }, words }).name).toBe('Ada');
  });
});
