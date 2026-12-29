import { describe, expect, it } from 'vitest';
import { teamSpotOf } from './teamSpotOf';
import { teamTalkWithOf } from './teamTalkWithOf';

const NAMES = ['Ada', 'Omar', 'Nora Vale', 'Sam Keller', 'Maximiliana'];

const people = new Map(
  NAMES.map((name, index) => [
    `U${index}`,
    { id: `U${index}`, name, isBot: false, isDeleted: false, avatarUrl: null },
  ]),
);

const spot = (line: string) =>
  teamSpotOf({
    channelId: 'C1',
    words: {
      channelNames: new Map([['C1', 'payments-api']]),
      channelWith: new Map([['C1', teamTalkWithOf({ line })]]),
      people,
    },
  });

describe('teamSpotOf', () => {
  it.each([
    ['public', '#payments-api'],
    ['private', '#payments-api'],
    ['direct U0', 'Ada'],
    ['direct U9', 'Someone'],
    ['direct', 'Someone'],
    ['group U0 U1', 'Ada, Omar'],
    ['group U0 U1 U2 U3 U4', 'Ada, Omar, Nora Vale and 2 more'],
  ])('names %s as %s', (line, label) => {
    expect(spot(line).label).toBe(label);
  });
});
