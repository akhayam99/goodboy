// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { formatDate } from '../../../shared/utils/time/formatDate';
import { slackMrkdwnToMarkdown } from './slackMrkdwnToMarkdown';

const USERS = new Map([['U024BE7LH', 'ada']]);
const CHANNELS = new Map([['C024BE7LR', 'eng-alerts']]);
const EMOJI = new Map([
  ['tada', '🎉'],
  ['wave', '👋'],
]);

type DrawnParams = {
  readonly text: string;
};

const markdownOf = ({ text }: DrawnParams): string =>
  slackMrkdwnToMarkdown({ text, userNames: USERS, channelNames: CHANNELS, emoji: EMOJI });

describe('slackMrkdwnToMarkdown', () => {
  it('turns slack link, mention and channel syntax into markdown', () => {
    const out = slackMrkdwnToMarkdown({
      text: 'see <https://goodboy.dev/docs|the docs> <@U024BE7LH> in <#C024BE7LR|eng-alerts>',
      userNames: USERS,
      channelNames: CHANNELS,
    });

    expect(out).toBe('see [the docs](https://goodboy.dev/docs) @ada in #eng-alerts');
  });

  it('converts single-delimiter bold and strike to their markdown pairs', () => {
    expect(slackMrkdwnToMarkdown({ text: '*ship it* and ~not this~ but _keep this_' })).toBe(
      '**ship it** and ~~not this~~ but _keep this_',
    );
  });

  it('leaves the words of code untouched and gives a fence its own lines', () => {
    const out = slackMrkdwnToMarkdown({
      text: 'run `a *b* c` then ```<x|y>``` on a &amp;&amp; b',
    });

    expect(out).toBe('run `a *b* c` then\n```\n<x|y>\n```\non a && b');
  });

  it('keeps a fence of many lines whole, its links as they were typed', () => {
    expect(
      markdownOf({
        text: 'log:\n```\nif (a &lt; b) *run*\n\nGET <https://acme.test/a_b>\n```\nok',
      }),
    ).toBe('log:\n```\nif (a < b) *run*\n\nGET https://acme.test/a_b\n```\nok');
  });

  it('unescapes after parsing so an escaped angle bracket never becomes link syntax', () => {
    expect(slackMrkdwnToMarkdown({ text: '&lt;https://evil.test|click&gt;' })).toBe(
      '\\<https://evil.test|click>',
    );
  });

  it.each([
    ['<@U999NOPE>', 'someone'],
    ['<@U999NOPE|bob>', '@bob'],
    ['<#C999NOPE>', 'a channel'],
    ['<#C999NOPE|>', 'a channel'],
    ['<!subteam^S0123>', 'a group'],
    ['<!subteam^S0123|@payments>', '@payments'],
    ['<!here>', '@here'],
    ['<!channel|channel>', '@channel'],
    ['<!everyone>', '@everyone'],
  ])('writes %s as "%s" and never as a code', (entity, expected) => {
    expect(markdownOf({ text: `ping ${entity} now` })).toBe(`ping ${expected} now`);
  });

  it('writes a date the way the app does, with its link, or the words it came with', () => {
    const day = formatDate({ at: 1_782_000_000_000 });
    expect(markdownOf({ text: 'due <!date^1782000000^{date_short}|June>' })).toBe(`due ${day}`);
    expect(markdownOf({ text: '<!date^1782000000^{date}^https://acme.test|June>' })).toBe(
      `[${day}](https://acme.test)`,
    );
    expect(markdownOf({ text: 'due <!date^soon^{date}|in June>' })).toBe('due in June');
    expect(markdownOf({ text: 'due <!date^soon^{date}>' })).toBe('due a date');
  });

  it('draws the names of the table and leaves the others', () => {
    expect(markdownOf({ text: ':tada: *:wave::skin-tone-3: hi* :harborline: 10:30:45' })).toBe(
      '🎉 **👋🏼 hi** :harborline: 10:30:45',
    );
    expect(markdownOf({ text: '`:tada:` <https://acme.test|:tada: done>' })).toBe(
      '`:tada:` [🎉 done](https://acme.test)',
    );
    expect(slackMrkdwnToMarkdown({ text: ':tada:' })).toBe(':tada:');
  });

  it.each([
    ['2*3*4 and 5 * 3', '2*3*4 and 5 \\* 3'],
    ['**not bold**', '\\*\\*not bold\\*\\*'],
    ['the __init__ file', 'the \\_\\_init\\_\\_ file'],
    ['a snake_case_name', 'a snake_case_name'],
    ['* open', '\\* open'],
    ['~/logs and ~/tmp', '~/logs and ~/tmp'],
    ['C:\\*', 'C:\\\\\\*'],
    ['[docs](<https://acme.test>)', '\\[docs]([https://acme.test](https://acme.test))'],
    ['# 1 thing', '\\# 1 thing'],
    ['#1 thing', '#1 thing'],
  ])('shows %s as it was typed', (text, expected) => {
    expect(markdownOf({ text })).toBe(expected);
  });

  it('keeps marks in a link from closing the words around it', () => {
    expect(markdownOf({ text: '*<https://acme.test/a_b(c)|a [b] c>*' })).toBe(
      '**[a (b) c](https://acme.test/a_b%28c%29)**',
    );
    expect(markdownOf({ text: '_see <https://acme.test/a_b|docs>_' })).toBe(
      '*see [docs](https://acme.test/a_b)*',
    );
  });

  it('keeps the lines, the lists and the quotes', () => {
    expect(markdownOf({ text: 'one\ntwo\n\nthree' })).toBe('one  \ntwo\n\nthree');
    expect(markdownOf({ text: 'todo\n• a\n    ◦ b\n• c\nafter' })).toBe(
      'todo\n- a\n    - b\n- c\n\nafter',
    );
    expect(markdownOf({ text: '1. a\n2. b' })).toBe('1. a\n2. b');
    expect(markdownOf({ text: '&gt; said *so*\nyes' })).toBe('> said **so**\nyes');
    expect(markdownOf({ text: 'he said\n&gt;&gt;&gt;one\n\ntwo' })).toBe(
      'he said\n> one\n>\n> two',
    );
  });

  it('is not fooled by a control character in the text', () => {
    expect(markdownOf({ text: '\u00000\u0000 `code`' })).toBe('0 `code`');
  });

  it('gives nothing for nothing', () => {
    expect(markdownOf({ text: '' })).toBe('');
    expect(markdownOf({ text: '``````' })).toBe('');
  });

  it('leaves twenty thousand brackets that open nothing as they are', () => {
    expect(markdownOf({ text: '[a'.repeat(20_000) })).toBe('[a'.repeat(20_000));
  });
});
