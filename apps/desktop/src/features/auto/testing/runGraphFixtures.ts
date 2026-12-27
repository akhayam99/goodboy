import type { AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type Agent,
  type AgentId,
  type AutoDelegationId,
  type ProviderRunId,
} from '@goodboy/types';
import { agentFixture } from '../../../__tests__/helpers/actionFixtures';
import type {
  AutoDeliveredResult,
  AutoReadMessage,
  AutoRefusal,
  AutoTreeView,
} from '../../../store/slices/auto-view/state';
import { FIXTURE_ROOT, FIXTURE_NOW, aDelegation, aView } from './autoViewFixtures';
import { runGraphOf } from '../graph/runGraphOf';
import type { RunGraph } from '../graph/runGraphTypes';

type AgentParams = {
  readonly key: string;
  readonly status?: Agent['status'];
  readonly parent?: string | null;
  readonly sourceKind?: Agent['sourceKind'];
  readonly name?: string;
  readonly kind?: string;
};

export const gAgent = ({
  key,
  status = 'completed',
  parent = null,
  sourceKind,
  name = `agent ${key}`,
  kind,
}: AgentParams): Agent =>
  agentFixture({
    id: brandId<AgentId>({ value: `agent-${key}` }),
    status,
    name,
    parentAgentId: parent === null ? FIXTURE_ROOT : brandId<AgentId>({ value: `agent-${parent}` }),
    ...(sourceKind === undefined ? {} : { sourceKind }),
    ...(kind === undefined ? {} : { kind }),
  });

export const gRootAgent = (): Agent =>
  agentFixture({
    id: FIXTURE_ROOT,
    status: 'running',
    name: 'Robin Hale',
    kind: 'implementer',
  });

type DelegationParams = {
  readonly key: string;
  readonly role?: string;
  readonly at: number;
  readonly runId?: string | null;
  readonly state?: AutoDelegation['state'];
  readonly outcome?: AutoDelegation['outcome'];
  readonly retryOf?: string | null;
  readonly replaces?: string | null;
  readonly result?: unknown;
  readonly routing?: Readonly<Record<string, unknown>>;
  readonly isAdopted?: boolean;
  readonly closed?: 'done' | 'skipped' | 'discarded';
  readonly settledAt?: number | null;
  readonly step?: string;
};

export const gDelegation = ({
  key,
  role = 'implementer',
  at,
  runId = null,
  state = 'settled',
  outcome = 'completed',
  retryOf = null,
  replaces = null,
  result = null,
  routing = {},
  isAdopted = false,
  closed,
  settledAt = at + 1_000,
  step,
}: DelegationParams): AutoDelegation => {
  const base = aDelegation({
    key,
    role,
    state,
    outcome: state === 'settled' ? outcome : null,
    result,
    routing,
    replaces,
    settledAt: state === 'settled' ? settledAt : null,
  });
  return {
    ...base,
    createdAt: at,
    retryOf: retryOf === null ? null : brandId<AutoDelegationId>({ value: retryOf }),
    isAdopted,
    request: {
      ...base.request,
      ...(step === undefined ? {} : { step }),
      ...(closed === undefined ? {} : { closed: { as: closed, reason: 'closed by Robin Hale' } }),
    },
    ...(runId === null ? {} : { spawnedByRunId: runId }),
  };
};

type ResultParams = {
  readonly runId: string;
  readonly key: string;
  readonly role?: string;
  readonly outcome?: AutoDeliveredResult['outcome'];
};

export const gResult = ({
  runId,
  key,
  role = 'implementer',
  outcome = 'completed',
}: ResultParams): AutoDeliveredResult => ({
  runId: brandId<ProviderRunId>({ value: runId }),
  delegationId: `delegation-${key}`,
  childAgentId: brandId<AgentId>({ value: `agent-${key}` }),
  role,
  provider: 'anthropic',
  model: 'opus',
  outcome,
  summary: null,
  outcomeLine: null,
  artifacts: [],
});

type RefusalParams = {
  readonly id: string;
  readonly at: number;
  readonly runId: string;
  readonly readBy?: string | null;
  readonly action?: string;
  readonly code?: string;
  readonly roles?: ReadonlyArray<string>;
};

export const gRefusal = ({
  id,
  at,
  runId,
  readBy = null,
  action = 'delegate',
  code = 'same_brief_relaunch',
  roles = ['tester'],
}: RefusalParams): AutoRefusal => ({
  rowId: id,
  createdAt: at,
  runId,
  readByRunId: readBy,
  action,
  code,
  roles,
});

type ViewParams = {
  readonly delegations?: ReadonlyArray<AutoDelegation>;
  readonly results?: ReadonlyArray<AutoDeliveredResult>;
  readonly refusals?: ReadonlyArray<AutoRefusal>;
  readonly messageTimes?: ReadonlyArray<number>;
};

export const gView = ({
  delegations = [],
  results = [],
  refusals = [],
  messageTimes = [],
}: ViewParams): AutoTreeView => ({
  ...aView({ delegations, deliveredResults: results }),
  refusals,
  requests: messageTimes.map((createdAt, index): AutoReadMessage => ({
    rowId: `message-${index}`,
    createdAt,
    text: 'Please look at the duplicate credit in Harborline',
    turn: index + 1,
  })),
});

type GraphParams = {
  readonly view: AutoTreeView;
  readonly agents: ReadonlyArray<Agent>;
  readonly spend?: ReadonlyMap<AgentId, number>;
};

const NO_TURNS: Readonly<Record<AgentId, undefined>> = {};
const NO_SPEND: ReadonlyMap<AgentId, number> = new Map();

export const graphOf = ({ view, agents, spend = NO_SPEND }: GraphParams): RunGraph =>
  runGraphOf({
    view,
    agents,
    turnByAgentId: NO_TURNS,
    openQuestionsByAgentId: NO_TURNS,
    spendByAgentId: spend,
  });

export const AT = FIXTURE_NOW;
