import { brandId, type IntegrationBindingId, type IntegrationCredentialId } from '@goodboy/types';
import type { SlackIntegrationBinding, TeamPerson, TeamThreadKey } from '@goodboy/types';
import type { SlackUser } from '../../../../../../features/integrations/slack/client';
import type { ProviderDisplayInfo } from '../../../../../../features/providers/providers';
import type { TeamChannel, TeamMessage } from '../../../../../../features/team/rows/teamSnapshot';
import { tomorrowAtNine } from '../../../../../../shared/later/tomorrowAtNine';
import { useAppStore } from '../../../../../../store';
import type { TeamFailure } from '../../../../../../store/slices/team/state';
import { teamThreadKeyOf } from '../../../../../../store/slices/team/teamThreadKeyOf';
import { sceneClock } from '../../../sceneClock';
import { WORKSPACE_ID } from '../../BoardScene';
import { mockSceneIpc } from '../../mockSceneIpc';
import { installSceneTeam } from '../../team/installSceneTeam';
import { sceneChannel } from '../../team/sceneChannel';
import { sceneMessage } from '../../team/sceneMessage';
import type { TeamSceneVariant } from './teamSceneTypes';
import { seedTalkSessions } from './seedTalkSessions';
import { seedTeamBell } from './seedTeamBell';
import { teamDraftRowsOf } from './teamDraftRowsOf';
import { TEAM_CHATS, TEAM_MARKED_CHATS, TEAM_REPLIES, teamSceneAnswerOf } from './teamAskSeed';
import { teamListOfChannel } from './teamListSeed';
import { TEAM_LOOK_CHATS, TEAM_MARKED_LOOKS } from './teamLookSeed';
import { seedTeamTasks, teamTaskAnswerOf } from './teamTaskSeed';
import { READ_ONLY_REACH, talksReachOf, teamTalksOf } from './teamTalksSeed';

type AgoParams = {
  readonly minutes: number;
};

type ChatterParams = AgoParams & {
  readonly by: string;
  readonly text: string;
};

type VariantParams = {
  readonly variant: TeamSceneVariant;
};

type ManyParams = {
  readonly count: number;
};

type BindingParams = {
  readonly channels: ReadonlyArray<TeamChannel>;
};

const ANCHOR = '2026-12-28T15:30:00Z';
const CLOCK = sceneClock({ anchor: ANCHOR });
const NOW = CLOCK.ms({ at: ANCHOR });
const DAY = 1_440;
const ME = 'U-ROBIN';
const KEY_ID = brandId<IntegrationCredentialId>({ value: 'mock-team-slack-key' });
const PERSON: TeamPerson = { source: 'slack', teamId: 'T-HARBORLINE', userId: ME };

const READER: ProviderDisplayInfo = {
  id: 'anthropic',
  label: 'Claude',
  binary: 'claude',
  connection: 'connected',
  error: null,
  version: null,
  identity: null,
  docsUrl: 'https://harborline.example/docs',
  capabilities: { models: [] },
};

const PEOPLE: ReadonlyArray<SlackUser> = [
  [ME, 'Robin Hale'],
  ['U-NORA', 'Nora Vale'],
  ['U-OMAR', 'Omar Teller'],
  ['U-DANA', 'Dana Ortiz'],
  ['U-SAM', 'Sam Kade'],
  ['U-LONG', 'Maximiliana Featherstonehaugh-Cholmondeley (Payments, on call)'],
].map(([id = '', name = '']) => ({ id, name, isBot: false, isDeleted: false, avatarUrl: null }));

const OTHERS = PEOPLE.map(({ id }) => id).filter((id) => id !== ME);

const talksIn = ({ variant }: VariantParams): number => (variant === 'talks-many' ? 312 : 6);

const hasTalks = ({ variant }: VariantParams): boolean =>
  variant === 'talks' ||
  variant === 'talk' ||
  variant === 'talk-session' ||
  variant === 'talk-sessions' ||
  variant === 'found' ||
  variant === 'session-private' ||
  variant === 'talks-many';

const LIST_COUNTS = { list: 182, 'list-one': 1, 'list-none': 0 } as const;

const isReadOnly = ({ variant }: VariantParams): boolean =>
  variant === 'read-only' ||
  variant === 'read-only-words' ||
  variant === 'read-only-mend' ||
  variant === 'read-only-draft';

const failureIn = ({ variant }: VariantParams): TeamFailure | null => {
  if (variant === 'key-unread') {
    return 'mac';
  }
  return variant === 'key' || variant === 'away' ? variant : null;
};

const tsAgo = ({ minutes }: AgoParams): string => `${Math.floor(NOW / 1000) - minutes * 60}.000100`;

const REFUND_TS = tsAgo({ minutes: 95 });
export const LOST_THREAD = {
  channelId: 'C-PAYMENTS',
  threadTs: tsAgo({ minutes: 40 * DAY }),
} as const satisfies TeamThreadKey;
const RETRY_TS = tsAgo({ minutes: 3 * 60 });
const LONG_TS = tsAgo({ minutes: 5 * DAY });

const refundReplies: ReadonlyArray<TeamMessage> = [
  sceneMessage({
    ts: tsAgo({ minutes: 80 }),
    threadTs: REFUND_TS,
    by: 'U-OMAR',
    text: 'I can repeat it with *two partial refunds* on one invoice. The total comes back one cent short.',
    reactions: [{ name: 'eyes', count: 2, users: ['U-NORA', 'U-SAM'] }],
  }),
  sceneMessage({
    ts: tsAgo({ minutes: 78 }),
    threadTs: REFUND_TS,
    by: 'U-OMAR',
    text: 'It rounds in `splitRefund()`, before the sum:\n```\nconst part = Math.round(total / count);\n```',
  }),
  sceneMessage({
    ts: tsAgo({ minutes: 4 }),
    threadTs: REFUND_TS,
    by: 'U-NORA',
    text: `<@${ME}> does the fix land before Friday? Northwind asked again.`,
  }),
];

const refund = sceneMessage({
  ts: REFUND_TS,
  by: 'U-NORA',
  text: 'Two invoices of Northwind are off by one cent after a refund. Has anyone seen this?',
  replies: refundReplies,
  fileNames: ['northwind-invoices.pdf'],
  reactions: [{ name: 'thumbsup', count: 1, users: ['U-DANA'] }],
});

const retry = sceneMessage({
  ts: RETRY_TS,
  by: 'U-OMAR',
  text: `<@${ME}> can you look at the retry queue of notify-relay when you have a minute?`,
});

const longWords = `<@${ME}> ${'the settlement export of ledger-core for Harborline, Northwind, Acme and Cascadia '.repeat(6)}`;

const longReplies: ReadonlyArray<TeamMessage> = Array.from({ length: 60 }, (_, index) =>
  sceneMessage({
    ts: tsAgo({ minutes: 4 * DAY - index * 60 }),
    threadTs: LONG_TS,
    by: ['U-OMAR', 'U-SAM', 'U-LONG'][index % 3] ?? 'U-OMAR',
    text:
      index === 59
        ? longWords
        : `Step ${index + 1} of the export is checked, https://example.invalid/runs/${index}`,
  }),
);

const longHead = sceneMessage({
  ts: LONG_TS,
  by: 'U-LONG',
  text: 'How do we split the nightly export without holding the lock on ledger-core for the whole run?',
  replies: longReplies,
});

const chatterOf = ({ minutes, by, text }: ChatterParams) => ({
  head: sceneMessage({ ts: tsAgo({ minutes }), by, text }),
});

const PAYMENTS = sceneChannel({
  channelId: 'C-PAYMENTS',
  name: 'payments-api',
  threads: [
    { head: refund, replies: refundReplies, lastReadTs: tsAgo({ minutes: 60 }) },
    chatterOf({ minutes: 12, by: 'U-SAM', text: 'The new webhook signature is on staging.' }),
    chatterOf({ minutes: 50, by: 'U-DANA', text: '<!here> deploy of payments-api at 17:00.' }),
    chatterOf({
      minutes: 400,
      by: 'U-OMAR',
      text: 'Coverage of the refund tests is back above 90%.',
    }),
    chatterOf({ minutes: 900, by: 'U-SAM', text: 'Who owns the invoice template?' }),
  ],
});

const RELAY = sceneChannel({
  channelId: 'C-RELAY',
  name: 'notify-relay',
  threads: [
    { head: retry },
    chatterOf({ minutes: 200, by: 'U-DANA', text: 'Queue depth is back to normal.' }),
  ],
});

const LEDGER = sceneChannel({
  channelId: 'C-LEDGER',
  name: 'ledger-core',
  threads: [
    chatterOf({ minutes: 300, by: 'U-SAM', text: 'Snapshot diff for Friday is attached.' }),
  ],
});

const LONG = sceneChannel({
  channelId: 'C-LONG',
  name: 'customer-northwind-settlement-export-and-reconciliation-war-room-for-the-quarter',
  threads: [
    { head: longHead, replies: longReplies, lastReadTs: tsAgo({ minutes: 2 * DAY }) },
    chatterOf({ minutes: 30, by: 'U-LONG', text: longWords.replace(`<@${ME}> `, '') }),
  ],
});

const OWN_WORDS = sceneChannel({
  channelId: 'C-RELEASES',
  name: 'releases',
  threads: Array.from({ length: 43 }, (_, index) =>
    chatterOf({
      minutes: 600 + index * 90,
      by: ME,
      text:
        ['on it, will ping you when it lands', 'nice one :raised_hands:'][index % 3] ??
        'yep, same here',
    }),
  ),
});

const ROBOTS = sceneChannel({
  channelId: 'C-ROBOTS',
  name: 'builds',
  threads: Array.from({ length: 23 }, (_, index) => ({
    head: sceneMessage({
      ts: tsAgo({ minutes: 5 + index * 20 }),
      by: null,
      robotName: 'Harborline builds',
      text: `payments-api #${318 - index} ${index % 4 === 0 ? 'failed on main' : 'passed'}`,
    }),
  })),
});

const manyChannels = ({ count }: ManyParams): ReadonlyArray<TeamChannel> =>
  Array.from({ length: count }, (_, index) =>
    sceneChannel({
      channelId: `C-MANY-${index}`,
      name:
        ['releases', 'design', 'support', 'on-call', 'reading-list'][index % 5] + `-${index + 1}`,
      threads:
        index < 7
          ? [
              chatterOf({
                minutes: 40 + index * 33,
                by: 'U-SAM',
                text: `Notes of the ${index + 1}. sync are up.`,
              }),
            ]
          : [chatterOf({ minutes: (2 + index) * DAY, by: 'U-DANA', text: 'See you on Monday.' })],
    }),
  );

const channelsOf = ({ variant }: VariantParams): ReadonlyArray<TeamChannel> => {
  switch (variant) {
    case 'connect':
    case 'channels-none':
      return [];
    case 'channels-one':
      return [PAYMENTS];
    case 'fifty':
      return [PAYMENTS, RELAY, LEDGER, ROBOTS, ...manyChannels({ count: 46 })];
    case 'all-read':
      return [LEDGER, ...manyChannels({ count: 6 })];
    case 'long':
    case 'thread-long':
    case 'ask-many':
    case 'task-long':
      return [LONG, PAYMENTS];
    case 'list':
    case 'list-one':
    case 'list-none':
      return [
        teamListOfChannel({ me: ME, people: OTHERS, tsAgo, count: LIST_COUNTS[variant] }),
        RELAY,
      ];
    case 'robots':
      return [ROBOTS];
    case 'channel-failed':
      return [{ ...PAYMENTS, failure: 'http' }, RELAY];
    case 'first-look':
      return [];
    case 'reading':
      return manyChannels({ count: 50 }).map((channel, index) =>
        index < 12
          ? channel
          : sceneChannel({ channelId: channel.channelId, name: channel.name, isRead: false }),
      );
    case 'home':
    case 'key':
    case 'away':
    case 'key-unread':
    case 'thread':
    case 'thread-gone':
    case 'thread-failed':
    case 'reply':
    case 'refused':
    case 'refused-right':
    case 'refused-key':
    case 'refused-place':
    case 'read-only':
    case 'read-only-words':
    case 'read-only-mend':
    case 'read-only-draft':
    case 'unsure':
    case 'unsure-network':
    case 'search':
    case 'moved-note':
    case 'bell':
    case 'ask-none':
    case 'ask-answer':
    case 'ask-failed':
    case 'ask-slow':
    case 'ask-check':
    case 'ask-found':
    case 'ask-wide':
    case 'ask-limit':
    case 'ask-missed':
    case 'ask-looking':
    case 'ask-empty':
    case 'ask-marks':
    case 'ask-marks-home':
    case 'ask-linked':
    case 'ask-task':
    case 'ask-session':
    case 'ask-link':
    case 'ask-draft':
    case 'ask-reply':
    case 'ask-fido':
    case 'draft':
    case 'draft-choice':
    case 'draft-over':
    case 'draft-newer':
    case 'draft-slow':
    case 'draft-failed':
    case 'task':
    case 'task-no-link':
    case 'task-made':
    case 'task-share':
      return [PAYMENTS, RELAY, LEDGER, ROBOTS, ...manyChannels({ count: 8 })];
    case 'bug-none':
    case 'bug-telling':
    case 'bug-looking':
    case 'bug-offered':
    case 'bug-looked':
    case 'bug-long':
    case 'bug-no-cause':
    case 'bug-failed':
    case 'bug-next':
    case 'bug-task':
    case 'bug-session':
    case 'bug-marks':
      return [{ ...PAYMENTS, name: 'bugs' }, RELAY, LEDGER, ROBOTS, ...manyChannels({ count: 8 })];
    case 'way-offer':
    case 'way-learning':
    case 'way-failed':
    case 'way-used':
      return [PAYMENTS, RELAY, OWN_WORDS, LEDGER];
    case 'talks':
    case 'talk':
    case 'talk-session':
    case 'talk-sessions':
    case 'found':
    case 'session-private':
    case 'talks-many':
      return [
        PAYMENTS,
        RELAY,
        ...teamTalksOf({ me: ME, people: OTHERS, tsAgo, count: talksIn({ variant }) }),
      ];
  }
};

const isSceneChannelFollowed = ({ kind, isFound }: TeamChannel): boolean =>
  !isFound && (kind === 'public' || kind === 'private');

const bindingOf = ({ channels }: BindingParams): SlackIntegrationBinding => ({
  id: brandId<IntegrationBindingId>({ value: 'mock-team-slack' }),
  workspaceId: WORKSPACE_ID,
  projectId: null,
  credentialId: KEY_ID,
  provider: 'slack',
  createdAt: CLOCK.iso({ at: ANCHOR }),
  updatedAt: CLOCK.iso({ at: ANCHOR }),
  config: {
    teamId: PERSON.teamId,
    teamName: 'Harborline',
    userId: ME,
    userName: 'Robin Hale',
    isToldWhenNamed: channels.length === 0 ? undefined : true,
    followedChannels: channels
      .filter(isSceneChannelFollowed)
      .map(({ channelId: id, name }) => ({ id, name })),
    hasSelectedChannels: true,
    includePrivate: false,
    agentPolicy: { readFollowed: 'allow', readOthers: 'off', reply: 'ask', react: 'ask' },
    signature: { agents: true, own: false, text: 'Written with Goodboy' },
  },
});

export const installTeamScene = ({ variant }: VariantParams): void => {
  const channels = channelsOf({ variant });
  const isFirstLook = variant === 'first-look';
  mockSceneIpc((command, payload) => {
    if (command === 'db_select' && JSON.stringify(payload).includes('schema_version')) {
      return [{ applied_at: NOW + 1 }];
    }
    if (variant === 'read-only-draft' && command === 'db_select') {
      return teamDraftRowsOf({
        payload,
        channelId: 'C-PAYMENTS',
        threadTs: REFUND_TS,
        at: NOW,
      });
    }
    const taskAnswer = teamTaskAnswerOf({ variant, command });
    if (taskAnswer !== null) {
      return taskAnswer;
    }
    if (command === 'summarize_session') {
      return teamSceneAnswerOf({ variant });
    }
    if (command === 'slack_list_channels') {
      return manyChannels({ count: 9 }).map(({ channelId: id, name }) => ({
        id,
        name,
        isMember: true,
        kind: 'public',
        topic: null,
        memberCount: 12,
      }));
    }
    return null;
  });
  const isLong = variant === 'ask-many';
  const key = teamThreadKeyOf({
    workspaceId: WORKSPACE_ID,
    channelId: isLong ? 'C-LONG' : 'C-PAYMENTS',
    threadTs: isLong ? LONG_TS : REFUND_TS,
  });
  const chat = TEAM_CHATS[variant] ?? TEAM_LOOK_CHATS[variant];
  const isAsideOpen =
    variant.startsWith('ask-') ||
    TEAM_LOOK_CHATS[variant] !== undefined ||
    variant === 'draft-choice';
  const isMarked =
    variant === 'ask-marks' || variant === 'ask-marks-home' || variant === 'bug-marks';
  const marked = isMarked
    ? Object.fromEntries(
        (variant === 'bug-marks' ? TEAM_MARKED_LOOKS : TEAM_MARKED_CHATS).map((turns, index) => [
          teamThreadKeyOf({
            workspaceId: WORKSPACE_ID,
            channelId: index === 0 ? 'C-RELAY' : 'C-PAYMENTS',
            threadTs: index === 0 ? RETRY_TS : tsAgo({ minutes: 50 }),
          }),
          turns,
        ]),
      )
    : {};
  const reply = TEAM_REPLIES[variant];
  installSceneTeam({
    workspaceId: WORKSPACE_ID,
    person: PERSON,
    people: PEOPLE,
    channels,
    threadFailures:
      variant === 'thread-gone' || variant === 'thread-failed' || variant === 'list-none'
        ? [{ ...LOST_THREAD, kind: variant === 'thread-failed' ? 'http' : 'not_found' }]
        : [],
    channelReads: channels.map(({ channelId }) => ({
      channelId,
      startTs: variant === 'all-read' ? tsAgo({ minutes: 0 }) : tsAgo({ minutes: 20 }),
      readTs: '0',
    })),
    marks:
      variant === 'home'
        ? [
            {
              id: 'mock-later',
              channelId: 'C-LEDGER',
              threadTs: tsAgo({ minutes: 300 }),
              kind: 'later',
              lastTs: tsAgo({ minutes: 300 }),
              until: tomorrowAtNine({ now: NOW }),
              createdAt: NOW,
              updatedAt: NOW,
            },
          ]
        : [],
    failure: failureIn({ variant }),
    ...(isReadOnly({ variant }) && { reach: READ_ONLY_REACH }),
    ...(hasTalks({ variant }) && { reach: talksReachOf({ count: talksIn({ variant }) }) }),
  });
  useAppStore.setState((state) => ({
    workspaceIntegrations: {
      ...state.workspaceIntegrations,
      [WORKSPACE_ID]:
        variant === 'connect' ? [] : [bindingOf({ channels: isFirstLook ? [PAYMENTS] : channels })],
    },
    integrationKeyChecks: {
      ...state.integrationKeyChecks,
      [KEY_ID]: { status: 'works', checkedAt: NOW },
    },
    ...(isFirstLook && { teamFeeds: {} }),
    providers: variant === 'ask-none' ? [] : [READER],
    teamReplies: reply === undefined ? {} : { [key]: reply },
    teamChats: { ...marked, ...(chat !== undefined && { [key]: chat }) },
    teamAsides:
      isAsideOpen && !isMarked && variant !== 'ask-empty'
        ? {
            [key]: {
              isOpen: true,
              question: variant === 'ask-reply' ? 'does it land before Friday?' : '',
              seen: [],
            },
          }
        : {},
  }));
  if (variant === 'talk-session' || variant === 'talk-sessions') {
    seedTalkSessions({ channelId: 'D-SCENE-0', count: variant === 'talk-session' ? 1 : 12 });
  }
  if (variant === 'bug-next') {
    seedTalkSessions({ channelId: 'C-PAYMENTS', threadTs: REFUND_TS, count: 1 });
  }
  if (variant === 'ask-linked') {
    seedTalkSessions({ channelId: 'C-PAYMENTS', threadTs: REFUND_TS, count: 1 });
    void useAppStore.getState().noteTeamTask({
      workspaceId: WORKSPACE_ID,
      channelId: 'C-PAYMENTS',
      threadTs: REFUND_TS,
      task: { key: 'LED-12', url: 'https://linear.app/harborline/issue/LED-12' },
    });
  }
  seedTeamTasks({ variant });
  if (variant === 'bell') {
    seedTeamBell({ channelId: 'C-PAYMENTS', threadTs: REFUND_TS, reasonTs: tsAgo({ minutes: 4 }) });
  }
};
