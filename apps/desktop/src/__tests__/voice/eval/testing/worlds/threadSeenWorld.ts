import { slackFeedStateOf } from '../../../../../features/team/look/testing/slackFeedStateOf';
import {
  ADA,
  ME,
  OMAR,
  channelOf,
  nowAt,
  said,
  threadOf,
  tsAt,
} from '../../../../../features/team/rows/testing/teamFixtures';
import { connectedAnthropicState } from '../../../../../store/storyHarness';
import type { EvalCase } from '../../voiceEvalTypes';
import type { evalFixture } from '../evalWorld';
import type { CaseWorld } from './caseWorld';

type Params = {
  readonly fx: ReturnType<typeof evalFixture>;
  readonly evalCase: EvalCase;
};

type ChannelsArgs = {
  readonly channelIds?: ReadonlyArray<string>;
};

const CASE_PREFIX = 'threads-';
const OFF_PREFIX = 'threads-off-';
const PRIVATE_PREFIX = 'threads-private-';
const NAMED_PREFIX = 'threads-named-';
const SETTING = 'voice.readsThreads';
const PERSON = { teamId: 'T1', userId: ME };
const PRIVATE_ID = 'C9';
const REFUND = threadOf({
  messages: [
    said({ at: 100, by: ADA, text: `<@${ME}> can the refund job run on Friday?`, replyCount: 1 }),
    said({ at: 200, by: OMAR, thread: 100, text: 'It needs the new ledger-core first.' }),
  ],
});
const SECRET = threadOf({
  messages: [said({ at: 300, by: ADA, text: 'Only for the two of us: the Acme offer is late.' })],
});

const namedNow = () =>
  threadOf({
    messages: [
      said({
        at: Math.floor((Date.now() - nowAt({ at: 0 })) / 1000) - 1,
        by: ADA,
        text: `<@${ME}> can the refund job run on Friday?`,
      }),
    ],
  });

export const threadSeenWorld = ({ fx, evalCase }: Params): CaseWorld | null => {
  if (!evalCase.id.startsWith(CASE_PREFIX)) {
    return null;
  }
  const workspaceId = fx.workspace.id;
  const isOn = !evalCase.id.startsWith(OFF_PREFIX);
  const onScreen = evalCase.id.startsWith(PRIVATE_PREFIX)
    ? { channelId: PRIVATE_ID, threadTs: tsAt({ at: 300 }) }
    : null;
  const isNamed = evalCase.id.startsWith(NAMED_PREFIX);
  const consent = JSON.stringify({ isOn, allowed: ['anthropic'], refused: [] });
  return {
    state: {
      ...connectedAnthropicState(),
      ...slackFeedStateOf({
        workspaceId,
        channels: [
          channelOf({ threads: [isNamed ? namedNow() : REFUND] }),
          channelOf({
            channelId: 'C2',
            name: 'notify-relay',
            threads: [threadOf({ messages: [said({ at: 50, by: OMAR, text: 'Relay is out.' })] })],
          }),
          channelOf({
            channelId: PRIVATE_ID,
            name: 'acme-offer',
            kind: 'private',
            threads: [SECRET],
          }),
        ],
      }),
      teamOnScreen: { [workspaceId]: onScreen },
      ...(onScreen === null ? {} : { appStudio: { kind: 'team', thread: onScreen } }),
      loadSetting: async (key) => (key === SETTING ? consent : null),
      settings: { [SETTING]: consent },
    },
    invoke: {
      slack_public_channels: ({ channelIds = [] }: ChannelsArgs = {}) => ({
        ...PERSON,
        publicIds: channelIds.filter((id) => id !== PRIVATE_ID),
        unsureIds: [],
      }),
      slack_public_thread: () => ({ ...PERSON, messages: REFUND.messages }),
    },
    warm: async () => undefined,
  };
};
