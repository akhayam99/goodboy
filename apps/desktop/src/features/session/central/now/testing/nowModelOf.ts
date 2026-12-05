import {
  brandId,
  type Agent,
  type IsoDateTime,
  type AgentId,
  type MountId,
  type TurnState,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { FIXTURE_NOW, FIXTURE_SESSION } from '../../../../auto/testing/autoViewFixtures';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { withoutAutoChildren } from '../../../../auto/withoutAutoChildren';
import { buildTimelineGroups } from '../../../timeline/buildTimelineGroups';
import type { SessionWorkModel } from '../../useSessionWorkModel';

export const NOW_SESSION = FIXTURE_SESSION;
export const NOW_CLOCK = FIXTURE_NOW;
export const NOW_MOUNT_API = brandId<MountId>({ value: 'mount-payments-api' });
export const NOW_MOUNT_LEDGER = brandId<MountId>({ value: 'mount-ledger-core' });

export const NOW_STARTED_AT = brandId<IsoDateTime>({ value: '2026-10-13T11:52:00.000Z' });

type StandaloneParams = {
  readonly key: string;
  readonly name: string;
  readonly status: Agent['status'];
  readonly kind?: string;
  readonly mountId?: MountId;
  readonly stoppedBy?: Agent['stoppedBy'];
};

export const aNowAgent = ({
  key,
  name,
  status,
  kind,
  mountId,
  stoppedBy,
}: StandaloneParams): Agent =>
  anAgent({
    id: brandId<AgentId>({ value: `agent-${key}` }),
    sessionId: NOW_SESSION,
    name,
    status,
    kind,
    mountId,
    stoppedBy,
    startedAt: status === 'pending' ? undefined : NOW_STARTED_AT,
  });

type ModelParams = {
  readonly agents: ReadonlyArray<Agent>;
  readonly autoTrees?: ReadonlyArray<AutoTreeView>;
  readonly turnByAgentId?: ReadonlyMap<string, TurnState>;
};

export const nowModelOf = ({
  agents,
  autoTrees = [],
  turnByAgentId = new Map(),
}: ModelParams): SessionWorkModel => ({
  entries: buildTimelineGroups({
    sessionId: NOW_SESSION,
    agents: withoutAutoChildren({ agents, views: autoTrees }),
    plans: [],
    artifacts: [],
    externalTasks: [],
    questions: [],
    worktrees: [],
    events: [],
    agentKindOverride: {},
  }).entries,
  agents,
  worktrees: [],
  settledStopIds: new Set(),
  events: [],
  autoTrees,
  unreadAgentIds: new Set(),
  liveAgentIds: undefined,
  owners: [],
  resolveFactsByAgentId: new Map(),
  jobFactsByAgentId: new Map(),
  autoFactsByAgentId: new Map(),
  turnByAgentId,
  isLoaded: true,
});
