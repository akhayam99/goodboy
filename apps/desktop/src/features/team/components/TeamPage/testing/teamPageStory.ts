import type { SlackIntegrationConfig, TeamThreadKey } from '@goodboy/types';
import { stubStoryInvoke } from '../../../../../store/storyHarness';
import {
  ADA,
  ME,
  OMAR,
  channelOf,
  nowAt,
  reachOf,
  said,
  threadOf,
  tsAt,
} from '../../../rows/testing/teamFixtures';
import type {
  TeamChannel,
  TeamMessage,
  TeamReach,
  TeamThreadFailure,
} from '../../../rows/teamSnapshot';

export const NOW = 7_200;
export const PERSON = { teamId: 'T1', userId: ME };
export const PEOPLE = [
  { id: ME, name: 'Robin', isBot: false, isDeleted: false, avatarUrl: null },
  { id: ADA, name: 'Ada', isBot: false, isDeleted: false, avatarUrl: null },
  { id: OMAR, name: 'Omar', isBot: false, isDeleted: false, avatarUrl: null },
];

type ChannelParams = Partial<TeamChannel> & {
  readonly messages?: ReadonlyArray<TeamMessage>;
};

export const readChannel = ({ ...channel }: ChannelParams = {}): TeamChannel =>
  channelOf({ readAt: nowAt({ at: NOW }), repliesReadTo: tsAt({ at: NOW }), ...channel });

export const mention = said({ at: 100, by: ADA, text: `<@${ME}> can you look at the refund?` });
export const second = said({ at: 90, by: OMAR, text: `<@${ME}> is the export safe?` });
export const third = said({ at: 80, by: ADA, text: `<@${ME}> who owns ledger-core?` });
export const chatter = said({ at: 60, by: OMAR, text: 'deploy is out' });

export const threads = () =>
  readChannel({
    messages: [mention, second, third, chatter],
    threads: [mention, second, third, chatter].map((message) => threadOf({ messages: [message] })),
  });

export type Handlers = Readonly<Record<string, (args: unknown) => unknown>>;

type StubParams = {
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly threadFailures?: ReadonlyArray<TeamThreadFailure>;
  readonly reach?: Partial<TeamReach>;
  readonly handlers?: Handlers;
};

export const stubSlack = ({ channels, threadFailures = [], reach, handlers = {} }: StubParams) =>
  stubStoryInvoke({
    slack_reader_watch: () => PERSON,
    slack_reader_open_thread: () => undefined,
    slack_snapshot: () => ({ ...PERSON, ...reachOf(reach), channels, threadFailures }),
    slack_list_users: () => PEOPLE,
    slack_list_channels: () => [],
    slack_get_permalink: () => 'https://harborline.slack.com/archives/C1/p1',
    ...handlers,
  });

export type DrawParams = StubParams & {
  readonly asked?: TeamThreadKey | null;
  readonly config?: Partial<SlackIntegrationConfig>;
};
