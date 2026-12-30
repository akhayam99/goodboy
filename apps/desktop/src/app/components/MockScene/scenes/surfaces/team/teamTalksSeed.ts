import type { TeamChannel, TeamReach } from '../../../../../../features/team/rows/teamSnapshot';
import { sceneChannel } from '../../team/sceneChannel';
import { sceneMessage } from '../../team/sceneMessage';

type AgoParams = {
  readonly minutes: number;
};

type Params = {
  readonly me: string;
  readonly people: ReadonlyArray<string>;
  readonly tsAgo: (params: AgoParams) => string;
  readonly count: number;
};

const FULL_RIGHTS = {
  canReadPrivate: true,
  canReadDirect: true,
  canReadGroupTalks: true,
  canReadMyGroups: true,
  canReply: true,
  canReact: true,
} as const satisfies TeamReach['rights'];

export const READ_ONLY_REACH: Pick<TeamReach, 'rights'> = {
  rights: {
    canReadPrivate: false,
    canReadDirect: false,
    canReadGroupTalks: false,
    canReadMyGroups: false,
    canReply: false,
    canReact: false,
  },
};

export const talksReachOf = ({ count }: Pick<Params, 'count'>): TeamReach => ({
  rights: FULL_RIGHTS,
  keyTurn: 1,
  myGroupIds: ['S-PAYMENTS'],
  talksRead: count > 60 ? { done: 60, total: count } : { done: count, total: count },
});

const TEXTS = [
  'Can we move the review to 15:00?',
  'The retry fix looks good, thank you.',
  'I left two notes on the export.',
  `Here is the whole story of the settlement: ${'the export of ledger-core for Harborline and Northwind '.repeat(5)}`,
];

export const teamTalksOf = ({ me, people, tsAgo, count }: Params): ReadonlyArray<TeamChannel> => {
  const talks = Array.from({ length: Math.min(count, 60) }, (_, index) => {
    const other = people[index % people.length] ?? me;
    const isMine = index > 0 && index % 4 !== 3;
    return sceneChannel({
      channelId: `D-SCENE-${index}`,
      name: '',
      kind: index === 2 ? 'group' : 'direct',
      withUserIds: index === 2 ? people.slice(0, 4) : [other],
      threads: [
        {
          head: sceneMessage({
            ts: tsAgo({ minutes: 9 + index * 47 }),
            by: isMine ? me : other,
            text: TEXTS[index % TEXTS.length] ?? '',
          }),
        },
      ],
    });
  });
  return [
    ...talks,
    sceneChannel({
      channelId: 'G-LAUNCH',
      name: 'harborline-launch',
      kind: 'private',
      threads: [
        {
          head: sceneMessage({
            ts: tsAgo({ minutes: 26 }),
            by: people[1] ?? me,
            text: 'The draft of the launch note is ready for a last look.',
          }),
        },
      ],
    }),
    sceneChannel({
      channelId: 'C-INCIDENT',
      name: 'incident-northwind',
      isFound: true,
      threads: [
        {
          head: sceneMessage({
            ts: tsAgo({ minutes: 18 }),
            by: people[2] ?? me,
            text: `<@${me}> do you know why the export of Northwind stopped at 14:02?`,
          }),
        },
      ],
    }),
  ];
};
