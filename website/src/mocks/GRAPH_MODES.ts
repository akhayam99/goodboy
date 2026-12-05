import type { GraphMode } from './GraphMode';
import { WORKSPACE_REPOS } from './WORKSPACE_REPOS';

const HAIKU_LOW = { provider: 'anthropic', name: 'Haiku 5.5 Low' } as const;
const KIMI_LOW = { provider: 'moonshot', name: 'Kimi K3 Low' } as const;
const KIMI_MEDIUM = { provider: 'moonshot', name: 'Kimi K3 Medium' } as const;
const OPUS_HIGH = { provider: 'anthropic', name: 'Opus 5.5 High' } as const;
const SONNET_MEDIUM = { provider: 'anthropic', name: 'Sonnet 5.5 Medium' } as const;
const SONNET_HIGH = { provider: 'anthropic', name: 'Sonnet 5.5 High' } as const;
const SOL_HIGH = { provider: 'codex', name: 'GPT-6.2 Sol High' } as const;
const SOL_MEDIUM = { provider: 'codex', name: 'GPT-6.1 Sol Medium' } as const;
const COMPOSER = { provider: 'cursor', name: 'Composer 2.5' } as const;

const ROW = 48;
const TOP = 30;

const MANY_CHANGES: Readonly<Record<string, string>> = {
  web: 'Updates nginx.conf',
  ledger: 'Bumps the TLS env',
  pay: 'Rotates tls.yaml',
  notify: 'Updates tls.yaml',
  infra: 'Adds the new cert chain',
};

const MANY_SHOWN = WORKSPACE_REPOS.flatMap((repo) => {
  const change = MANY_CHANGES[repo.id];
  return change === undefined ? [] : [{ ...repo, change }];
});

const MANY_MID = TOP + (ROW * MANY_SHOWN.length) / 2;

export const GRAPH_MODES: ReadonlyArray<GraphMode> = [
  {
    key: 'one',
    label: 'One project',
    task: 'Show the refund status as a badge',
    lastCol: 5,
    lanes: [{ id: 'web', repo: 'web-app', branch: 'hbl-412/refund-badge', hue: 255 }],
    nodes: [
      { id: 'lead', kind: 'lead', col: 0, y: 153, parents: [] },
      { id: 's', kind: 'scout', col: 1, y: 153, lane: 'web', model: HAIKU_LOW, parents: ['lead'] },
      { id: 'p', kind: 'planner', col: 2, y: 153, lane: 'web', model: OPUS_HIGH, parents: ['s'] },
      {
        id: 'i1',
        kind: 'implementer',
        col: 3,
        y: 102,
        lane: 'web',
        model: SOL_MEDIUM,
        parents: ['p'],
      },
      {
        id: 'i2',
        kind: 'implementer',
        col: 3,
        y: 204,
        lane: 'web',
        model: COMPOSER,
        parents: ['p'],
      },
      {
        id: 't',
        kind: 'tester',
        col: 4,
        y: 153,
        lane: 'web',
        model: KIMI_LOW,
        parents: ['i1', 'i2'],
      },
      { id: 'r', kind: 'reviewer', col: 5, y: 153, model: SONNET_HIGH, parents: ['t'] },
    ],
  },
  {
    key: 'two',
    label: 'Two projects',
    task: 'Refund status, from the API to the badge',
    lastCol: 6,
    lanes: [
      { id: 'web', repo: 'web-app', branch: 'hbl-412/refund-badge', hue: 255 },
      { id: 'pay', repo: 'payments-api', branch: 'hbl-412/refund-api', hue: 295 },
    ],
    nodes: [
      { id: 'lead', kind: 'lead', col: 0, y: 204, parents: [] },
      { id: 'sa', kind: 'scout', col: 1, y: 102, lane: 'web', model: HAIKU_LOW, parents: ['lead'] },
      { id: 'sb', kind: 'scout', col: 1, y: 314, lane: 'pay', model: KIMI_LOW, parents: ['lead'] },
      { id: 'p', kind: 'planner', col: 2, y: 204, model: OPUS_HIGH, parents: ['sa', 'sb'] },
      {
        id: 'ia1',
        kind: 'implementer',
        col: 3,
        y: 68,
        lane: 'web',
        model: COMPOSER,
        parents: ['sa', 'p'],
      },
      {
        id: 'ia2',
        kind: 'implementer',
        col: 3,
        y: 153,
        lane: 'web',
        model: SONNET_MEDIUM,
        parents: ['p'],
      },
      {
        id: 'ib1',
        kind: 'implementer',
        col: 3,
        y: 289,
        lane: 'pay',
        model: SOL_HIGH,
        parents: ['p', 'sb'],
      },
      {
        id: 'ib2',
        kind: 'implementer',
        col: 4,
        y: 246,
        lane: 'pay',
        model: SOL_MEDIUM,
        parents: ['ib1'],
      },
      {
        id: 'ib3',
        kind: 'implementer',
        col: 4,
        y: 340,
        lane: 'pay',
        model: KIMI_MEDIUM,
        parents: ['ib1'],
      },
      {
        id: 'ta1',
        kind: 'tester',
        col: 5,
        y: 94,
        lane: 'web',
        model: HAIKU_LOW,
        parents: ['ia1', 'ia2'],
      },
      {
        id: 'ta2',
        kind: 'tester',
        col: 5,
        y: 178,
        lane: 'web',
        model: COMPOSER,
        parents: ['ia2', 'ib2'],
      },
      {
        id: 'tb',
        kind: 'tester',
        col: 5,
        y: 293,
        lane: 'pay',
        model: KIMI_LOW,
        parents: ['ib2', 'ib3'],
      },
      {
        id: 'r',
        kind: 'reviewer',
        col: 6,
        y: 204,
        model: SONNET_HIGH,
        parents: ['ta1', 'ta2', 'tb'],
      },
    ],
  },
  {
    key: 'many',
    label: 'N projects',
    task: 'Move every service to the new TLS config',
    lastCol: 3,
    lanes: WORKSPACE_REPOS.map((repo) => ({
      id: repo.id,
      repo: repo.repo,
      branch: 'chore/tls-config',
      hue: repo.hue,
    })),
    nodes: [
      { id: 'lead', kind: 'lead', col: 0, y: MANY_MID, parents: [] },
      ...MANY_SHOWN.flatMap((repo, index) => [
        {
          id: `w-${repo.id}`,
          kind: 'repo' as const,
          col: 1,
          y: TOP + ROW * index,
          lane: repo.id,
          worktree: repo.worktree,
          parents: ['lead'],
        },
        {
          id: `t-${repo.id}`,
          kind: 'task' as const,
          col: 2,
          y: TOP + ROW * index,
          lane: repo.id,
          text: repo.change,
          parents: [`w-${repo.id}`],
        },
      ]),
      {
        id: 'more',
        kind: 'more',
        col: 1,
        y: TOP + ROW * MANY_SHOWN.length,
        text: `+${WORKSPACE_REPOS.length - MANY_SHOWN.length} more repos`,
        parents: ['lead'],
      },
      {
        id: 'r',
        kind: 'reviewer',
        col: 3,
        y: MANY_MID,
        model: SONNET_HIGH,
        parents: MANY_SHOWN.map((repo) => `t-${repo.id}`),
      },
    ],
  },
];
