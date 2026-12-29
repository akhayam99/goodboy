// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { formatDate } from '../../../shared/utils/time/formatDate';
import { slackPlainTextOf } from './slackPlainTextOf';

const USERS = new Map([['U1', 'Ada']]);
const CHANNELS = new Map([['C1', 'payments-api']]);
const EMOJI = new Map([['tada', '🎉']]);
const LONG_PATH = 'a'.repeat(2000);

type PlainParams = {
  readonly text: string;
};

const plainOf = ({ text }: PlainParams): string =>
  slackPlainTextOf({ text, userNames: USERS, channelNames: CHANNELS, emoji: EMOJI });

describe('slackPlainTextOf', () => {
  it.each([
    ['*bold* _italic_ ~gone~ `a *b*`', 'bold italic gone a *b*'],
    ['*_both_*', 'both'],
    ['2*3*4 a_b_c', '2*3*4 a_b_c'],
    ['<@U1> and <@U2>', '@Ada and someone'],
    ['<@U2|bob>', '@bob'],
    ['<#C1> and <#C2>', '#payments-api and a channel'],
    ['<!here> <!subteam^S1|@eng> <!subteam^S2>', '@here @eng a group'],
    ['<!date^1782000000^{date}|June>', formatDate({ at: 1_782_000_000_000 })],
    ['<!date^bad^{date}|June>', 'June'],
    ['<https://acme.test/x|the *page*>', 'the *page*'],
    ['<https://acme.test/x?a=1&amp;b=2>', 'acme.test/x?a=1&b=2'],
    [`see <https://acme.test/${LONG_PATH}?q=1> now`, 'see acme.test now'],
    ['<mailto:ada@acme.test|ada@acme.test>', 'ada@acme.test'],
    ['<mailto:ada@acme.test>', 'ada@acme.test'],
    [':tada: done :harborline:', '🎉 done :harborline:'],
    ['&lt;b&gt; &amp;amp;', '<b> &amp;'],
    ['one\n\n  two\t three', 'one two three'],
    ['• one\n    ◦ two', 'one two'],
    ['&gt; quoted\nyes', 'quoted yes'],
    ['&gt;&gt;&gt; all of\nit', 'all of it'],
    [
      'before ```\nconst a = 1;\nGET <https://acme.test/a>\n``` after',
      'before const a = 1; GET https://acme.test/a after',
    ],
    ['', ''],
    [' \n ', ''],
  ])('reads %j in one line', (text, expected) => {
    expect(plainOf({ text })).toBe(expected);
  });

  it('cuts a long message and never half a character', () => {
    const out = plainOf({ text: `${'a'.repeat(298)}🎉${'b'.repeat(40)}` });
    expect(out).toBe(`${'a'.repeat(298)}…`);
    expect(plainOf({ text: 'a'.repeat(300) })).toHaveLength(300);
  });

  it.each(['*'.repeat(40_000), '_a '.repeat(13_000), '<'.repeat(40_000), '['.repeat(40_000)])(
    'reads a hostile message of 40,000 characters at once',
    (text) => {
      const startedAt = performance.now();
      plainOf({ text });
      expect(performance.now() - startedAt).toBeLessThan(1000);
    },
  );
});
