// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { branchIdentifiersOf } from './branchIdentifiersOf';
import { slackThreadIdentifier, slackThreadTitle } from './threadFormulas';

const slack = ({ identifier, title }: { readonly identifier: string; readonly title: string }) =>
  branchIdentifiersOf({ tasks: [{ provider: 'slack', identifier, title }] });

describe('branchIdentifiersOf', () => {
  it.each([
    ['#payments-api', 'Slack thread'],
    ['Ada Moretti', 'Slack messages'],
    ['#payments-api', 'Thread in #payments-api'],
    ['Ada Moretti', 'Messages with Ada Moretti'],
    ['Cascadia › Slack messages', 'Slack messages'],
    ['#ops › Slack thread', 'Slack thread'],
  ])('names no branch after %s, %s', (identifier, title) => {
    expect(slack({ identifier, title })).toEqual([]);
  });

  it.each(['The refund is one cent short', `${'word '.repeat(20)}`, ''])(
    'keeps the thread of a public channel: %s',
    (text) => {
      const identifier = slackThreadIdentifier({ channelName: 'payments-api', text });
      expect(slack({ identifier, title: slackThreadTitle({ text }) })).toEqual([identifier]);
    },
  );

  it('keeps the key of a tracker', () => {
    const task = { provider: 'linear', identifier: 'HBL-412', title: 'Slack thread' } as const;
    expect(branchIdentifiersOf({ tasks: [task] })).toEqual(['HBL-412']);
  });
});
