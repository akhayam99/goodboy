import {
  brandId,
  type Agent,
  type AgentId,
  type ProviderRunId,
  type TurnEvent,
} from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { branchPlace, sessionPlace } from '../../../../../../store/slices/navigation/place';
import type { BranchTab } from '../../../../../../store/slices/navigation/types';
import type { HistoryRun } from '../../../../../../store/slices/history/types';
import { PUSH_FIXER_NAME } from '../../../../../../store/slices/history/pushFix/pushFixerName';
import { sceneClock } from '../../../sceneClock';
import { FIX_RUN_MOUNT, SESSION_ID, seedResolveScene } from '../../resolveSeed';
import { rebaseJobRunOf } from '../../u24/rebaseJobSeed';

const clock = sceneClock({ anchor: '2026-12-28T09:40:00.000Z' });
const startedAt = clock.iso({ at: '2026-12-28T09:38:00.000Z' });

export const REBASE_FIXER_ID = brandId<AgentId>({ value: 'mock-u25-agent-push-fixer' });
export const PUSH_FIXER_ID = brandId<AgentId>({ value: 'mock-fixing-push-other-fixer' });

export type FixingPushKind = 'rebase' | 'push' | 'two';

type AgentParams = {
  readonly id: AgentId;
  readonly ordinal: number;
};

const fixerOf = ({ id, ordinal }: AgentParams): Agent => ({
  id,
  sessionId: SESSION_ID,
  ordinal,
  name: PUSH_FIXER_NAME,
  kind: 'implementer',
  status: 'running',
  mountId: FIX_RUN_MOUNT.mountId,
  startedAt,
  providerOverride: 'anthropic',
  modelOverride: 'claude-sonnet-5-5',
  effort: 'medium',
});

const REBASE_FIXER = fixerOf({ id: REBASE_FIXER_ID, ordinal: 20 });
const PUSH_FIXER = fixerOf({ id: PUSH_FIXER_ID, ordinal: 21 });

const AGENTS: Readonly<Record<FixingPushKind, ReadonlyArray<Agent>>> = {
  rebase: [REBASE_FIXER],
  push: [PUSH_FIXER],
  two: [REBASE_FIXER, PUSH_FIXER],
};

const rebaseRun = (): HistoryRun => ({
  ...rebaseJobRunOf({ state: 'fixing-push', sessionId: SESSION_ID }),
  mountId: FIX_RUN_MOUNT.mountId,
});

const NO_EVENTS: ReadonlyArray<TurnEvent> = [];

type Params = {
  readonly kind: FixingPushKind;
  readonly tab?: BranchTab;
  readonly isOverview?: boolean;
};

export const seedFixingPush = ({ kind, tab = 'comments', isOverview = false }: Params): void => {
  const { navigate } = useAppStore.getState();
  seedResolveScene({ expandedThreadId: null });
  const agents = AGENTS[kind];
  const github = useAppStore.getState().sessionGithub[SESSION_ID];
  if (github === undefined) {
    throw new Error('The scene needs the seeded pull request.');
  }
  useAppStore.setState({
    navigate,
    mountGithub: {
      [FIX_RUN_MOUNT.mountId]: {
        ...github,
        mountId: FIX_RUN_MOUNT.mountId,
        projectId: FIX_RUN_MOUNT.projectId,
        branch: FIX_RUN_MOUNT.branch,
        revision: FIX_RUN_MOUNT.revision,
        repository: null,
        host: 'github',
        prs: github.pr === null ? [] : [github.pr],
        links: [],
      },
    },
    sessionProjectMounts: { [SESSION_ID]: [FIX_RUN_MOUNT] },
    sessionActiveMount: { [SESSION_ID]: FIX_RUN_MOUNT.mountId },
    sessionActiveProject: { [SESSION_ID]: FIX_RUN_MOUNT.projectId },
    loadSessionMounts: async () => [],
    sessionOpenQuestions: { [SESSION_ID]: [] },
    sessionPhaseRuns: { [SESSION_ID]: agents },
    agentTurnState: Object.fromEntries(
      agents.map((agent) => [
        agent.id,
        {
          kind: 'running' as const,
          runId: brandId<ProviderRunId>({ value: `${agent.id}-run` }),
          startedAt,
        },
      ]),
    ),
    transcripts: Object.fromEntries(agents.map((agent) => [agent.id, NO_EVENTS])),
    historyRuns: kind === 'push' ? {} : { [FIX_RUN_MOUNT.mountId]: rebaseRun() },
    branchPushFixes: {},
    pushFixOutcomes: {},
  });
  navigate({
    to: isOverview
      ? sessionPlace({ sessionId: SESSION_ID })
      : branchPlace({ sessionId: SESSION_ID, mountPath: FIX_RUN_MOUNT.worktreePath, tab }),
  });
};
