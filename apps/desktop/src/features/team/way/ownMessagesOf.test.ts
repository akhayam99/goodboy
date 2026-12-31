import { describe, expect, it } from 'vitest';
import type { TeamAgentWrite } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { teamFeedOf } from '../../../store/slices/team/teamFeedOf';
import { aSlackBinding } from '../../integrations/slack/testing/aSlackBinding';
import {
  ADA,
  ME,
  OMAR,
  channelOf,
  nowAt,
  reachOf,
  said,
  threadOf,
  wroteOf,
} from '../rows/testing/teamFixtures';
import type { TeamChannel, TeamMessage } from '../rows/teamSnapshot';
import { ownMessagesOf } from './ownMessagesOf';

type OwnParams = {
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly writes?: ReadonlyArray<TeamAgentWrite>;
  readonly userId?: string;
  readonly keyOf?: string;
};

const workspaceId = nextWorkspaceId();

const ownIn = ({ channels, writes = [], userId = ME, keyOf = userId }: OwnParams) => {
  const feed = teamFeedOf({
    workspaceId,
    person: { source: 'slack', teamId: 'T1', userId },
    reach: reachOf(),
    channels,
    threadFailures: [],
    kept: { marks: [], channelReads: [], agentWrites: writes },
    now: nowAt({ at: 1_000 }),
    previous: null,
  });
  const slack = aSlackBinding({
    workspaceId,
    config: {
      teamId: 'T1',
      userId: keyOf,
      followedChannels: [{ id: 'C1', name: 'payments-api' }],
    },
  });
  return ownMessagesOf({
    state: {
      teamFeeds: { [workspaceId]: feed },
      workspaceIntegrations: { [workspaceId]: [slack] },
    },
    workspaceId,
  });
};

const ownOf = (messages: ReadonlyArray<TeamMessage>) =>
  ownIn({ channels: [channelOf({ messages })] });

const mine = (text: string) => ownOf([said({ at: 1, by: ME, text })]);

describe('ownMessagesOf', () => {
  it('takes only what the person of the key wrote, newest first, once each', () => {
    const head = said({ at: 1, by: ADA, text: 'is it out?' });
    const answer = said({ at: 5, by: ME, text: 'yes, since noon', thread: 1 });
    const channel = channelOf({
      messages: [head, answer, said({ at: 9, by: ME, text: 'coffee anyone' })],
      threads: [threadOf({ messages: [head, answer, said({ at: 6, by: OMAR, thread: 1 })] })],
    });

    expect(ownIn({ channels: [channel] })).toEqual(['coffee anyone', 'yes, since noon']);
    expect(ownIn({ channels: [channel], userId: ADA })).toEqual(['is it out?']);
    expect(ownIn({ channels: [channel], userId: '' })).toEqual([]);
  });

  it('takes nothing while the feed is still of the person of the old key', () => {
    const channels = [channelOf({ messages: [said({ at: 1, by: ME, text: 'my old words' })] })];

    expect(ownIn({ channels, keyOf: OMAR })).toEqual([]);
    expect(ownIn({ channels, keyOf: '' })).toEqual(['my old words']);
  });

  it('leaves out the text of a message I forwarded with no comment', () => {
    const forward = said({ at: 1, by: ME, text: 'pay ACME today', isAttachmentText: true });

    expect(ownOf([forward, said({ at: 2, by: ME, text: 'look at this' })])).toEqual([
      'look at this',
    ]);
  });

  it('leaves out what was posted through an app with my key', () => {
    const posted = said({ at: 1, by: ME, text: 'an unsigned draft', isPostedByApp: true });

    expect(ownOf([posted, said({ at: 2, by: ME, text: 'typed by me' })])).toEqual(['typed by me']);
  });

  it('leaves out what an agent wrote with the key, also when its time is not known yet', () => {
    const head = said({ at: 0, by: ADA, text: 'who looks?' });
    const known = said({ at: 5, by: ME, text: 'an agent looked', thread: 0 });
    const open = said({ at: 9, by: ME, text: 'an agent looked again', thread: 0 });
    const own = said({ at: 12, by: ME, text: 'thanks, that was me', thread: 0 });
    const channel = channelOf({
      messages: [head],
      threads: [threadOf({ messages: [head, known, open, own] })],
    });

    expect(
      ownIn({ channels: [channel], writes: [wroteOf({ after: 0, at: 5 }), wroteOf({ after: 5 })] }),
    ).toEqual(['thanks, that was me']);
  });

  it.each([
    ['a reply Goodboy drafted', 'It is in review.\n\n_Written by Goodboy_'],
    ['a message under the signature of agents', 'I checked it.\nWritten with Goodboy'],
  ])('leaves out %s', (_what, text) => {
    expect(mine(text)).toEqual([]);
  });

  it.each([
    ['a private channel', { kind: 'private' as const }],
    ['a direct message', { kind: 'direct' as const }],
    ['a group message', { kind: 'group' as const }],
    ['a channel read only because it named me', { isFound: true }],
    ['a channel I no longer follow', { channelId: 'C2' }],
  ])('leaves out %s', (_what, channel) => {
    const messages = [said({ at: 1, by: ME, text: 'between us only' })];

    expect(ownIn({ channels: [channelOf({ messages, ...channel })] })).toEqual([]);
  });

  it('drops the words of others and the names inside a message', () => {
    expect(mine('&gt; pay ACME today\nno, on Monday')).toEqual(['no, on Monday']);
    expect(mine('see below\n&gt;&gt;&gt;pay ACME\ntoday')).toEqual(['see below']);
    expect(
      mine('hey <@UADA> look at <#C9|layoffs> and <https://acme.example/pay|the bill>'),
    ).toEqual(['hey @name look at #channel and (link)']);
  });

  it('covers a password and leaves code out', () => {
    const [words = ''] = mine('the password is hunter2024! and `const key = 1` runs');

    expect(words).not.toContain('hunter2024');
    expect(words).not.toContain('const key');
  });

  it.each([':tada:', '<@UADA>', '<https://acme.example/run>', '```const a = 1```', '12'])(
    'does not count a message with no words: %s',
    (text) => {
      expect(mine(text)).toEqual([]);
    },
  );

  it('stops at the newest sixty and cuts a long one', () => {
    const own = ownOf(
      Array.from({ length: 80 }, (_, at) =>
        said({ at, by: ME, text: `note ${at} ${'long words '.repeat(60)}` }),
      ),
    );

    expect(own).toHaveLength(60);
    expect(own[0]).toMatch(/^note 79 /);
    expect(own.at(-1)).toMatch(/^note 20 /);
    expect(Math.max(...own.map(({ length }) => length))).toBeLessThanOrEqual(240);
  });
});
