// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { TeamRow } from '../rows/teamRowTypes';
import { teamRowLineOf } from './teamRowLineOf';
import type { TeamWords } from './teamWordsTypes';

const words: TeamWords = {
  people: new Map(),
  userNames: new Map([
    ['UME', 'Robin Hale'],
    ['UME2', 'Robin Vale'],
    ['UADA', 'Ada'],
  ]),
  channelNames: new Map(),
  channelWith: new Map(),
  emoji: new Map(),
};

type LineParams = Partial<Pick<TeamRow, 'why' | 'reasonText'>>;

const lineOf = ({ why = 'named', reasonText = null }: LineParams) =>
  teamRowLineOf({
    row: { why, reasonText, title: 'the build is green', titleFiles: ['a.pdf'] },
    selfUserId: 'UME',
    words,
  });

describe('the line of a row that waits', () => {
  it.each([
    ['<@UME> is it safe?', 'is it safe?'],
    ['<@UME|robin>, is it safe?', 'is it safe?'],
    [' <@UME>: is it safe?', 'is it safe?'],
    ['<@UME> <@UADA> is it safe?', '@Ada is it safe?'],
  ])('leaves out my name when the row says Named you: %s', (reasonText, line) => {
    expect(lineOf({ reasonText })).toBe(line);
  });

  it.each([
    ['is it safe, <@UME>?', 'is it safe, @Robin Hale?'],
    ['<@UME2> is it safe?', '@Robin Vale is it safe?'],
    ['<@UME>', '@Robin Hale'],
    ['<@UME> ?', '@Robin Hale ?'],
  ])('keeps a name that is not only a call to me: %s', (reasonText, line) => {
    expect(lineOf({ reasonText })).toBe(line);
  });

  it.each(['answered', 'group', 'back', null] as const)('keeps my name when it says %s', (why) => {
    expect(lineOf({ why, reasonText: '<@UME> is it safe?' })).toBe('@Robin Hale is it safe?');
  });

  it('is the first message, or its files, when nothing waits', () => {
    expect(lineOf({ why: null })).toBe('the build is green');
  });
});
