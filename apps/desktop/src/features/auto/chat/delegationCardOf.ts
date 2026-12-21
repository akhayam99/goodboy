import { parseAutoDelegationRole } from '@goodboy/core/auto';
import type { AutoDelegation, AutoOutcome } from '@goodboy/db';
import type { Agent, AgentId } from '@goodboy/types';
import { modelLineOf, type ModelLine } from '../../providers/modelLine/modelLineOf';
import { AGENT_KIND_META, kindForRole, type AgentKind } from '../../session/agent-kind';
import { autoChildWordOf } from '../autoChildWordOf';
import { routingWhyOf, type RoutingWhyModel } from '../child/routingWhyOf';
import { autoSettledStateOf } from '../autoSettledStateOf';
import { delegationResultOf, type DelegationResultView } from './delegationResultOf';
import { textField } from './readJson';
import { settledStatusOf, type DelegationStatus } from './settledStatusOf';

export type DelegationCardModel = Readonly<{
  delegationId: string;
  childAgentId: AgentId;
  role: AgentKind;
  roleLabel: string;
  provider: string | null;
  model: string | null;
  effort: string | null;
  modelLine: ModelLine | null;
  task: string | null;
  reason: string | null;
  roleReason: string | null;
  doneWhen: string | null;
  modelReason: string | null;
  routingWhy: RoutingWhyModel | null;
  stepWord: string | null;
  decisionLine: string | null;
  status: DelegationStatus;
  isRevision: boolean;
  reviseVersion: number | null;
  isOpen: boolean;
  result: DelegationResultView | null;
}>;

type StatusParams = {
  readonly delegation: AutoDelegation;
  readonly isReplaced: boolean;
  readonly isLeadActive: boolean;
};

const RETRIED: DelegationStatus = {
  state: 'retried',
  word: autoChildWordOf({ state: 'retried' }),
  tone: 'neutral',
  isLive: false,
  node: 'skipped',
};

const LEAD_HANDLING: DelegationStatus = {
  state: 'leadHandling',
  word: autoChildWordOf({ state: 'leadHandling' }),
  tone: 'neutral',
  isLive: false,
  node: 'skipped',
};

const RETURNED: DelegationStatus = {
  state: 'returned',
  word: autoChildWordOf({ state: 'returned' }),
  tone: 'neutral',
  isLive: false,
  node: 'skipped',
};

const settledStatusOfDelegation = ({
  delegation,
  isReplaced,
  isLeadActive,
}: StatusParams): DelegationStatus => {
  const outcome = delegation.outcome ?? 'failed';
  const state = autoSettledStateOf({ outcome, isReplaced, isLeadActive });
  if (state === 'retried') {
    return RETRIED;
  }
  if (state === 'leadHandling') {
    return LEAD_HANDLING;
  }
  if (outcome !== 'blocked') {
    return settledStatusOf({ outcome });
  }
  return state === 'done' ? settledStatusOf({ outcome: 'completed' }) : RETURNED;
};

type ResultParams = {
  readonly delegation: AutoDelegation;
  readonly isReplaced: boolean;
};

const resultOutcomeOf = ({
  delegation,
  isReplaced,
}: ResultParams): AutoOutcome | null | undefined => {
  if (delegation.outcome !== 'blocked') {
    return undefined;
  }
  return autoSettledStateOf({ outcome: delegation.outcome, isReplaced, isLeadActive: false }) ===
    'done'
    ? 'completed'
    : null;
};

const delegationStatusOf = ({
  delegation,
  isReplaced,
  isLeadActive,
}: StatusParams): DelegationStatus => {
  if (delegation.isStopping && delegation.state !== 'settled') {
    return { state: 'stopping', word: 'Stopping', tone: 'neutral', isLive: true };
  }
  switch (delegation.state) {
    case 'accepted':
      return { state: 'queued', word: 'Queued', tone: 'neutral', isLive: false };
    case 'awaiting_confirm':
      return {
        state: 'confirming',
        word: 'Needs you',
        tone: 'warning',
        isLive: false,
        node: 'approval',
      };
    case 'starting':
      return { state: 'starting', word: 'Starting', tone: 'info', isLive: true };
    case 'running':
      return { state: 'running', word: 'Running', tone: 'info', isLive: true };
    case 'paused':
      return {
        state: 'paused',
        word: 'Needs you',
        tone: 'warning',
        isLive: false,
        node: 'question',
      };
    case 'settled':
      return settledStatusOfDelegation({ delegation, isReplaced, isLeadActive });
    default: {
      const exhaustive: never = delegation.state;
      return exhaustive;
    }
  }
};

const STEP_WORDS: ReadonlyMap<string, string> = new Map([
  ['light', 'Light step'],
  ['standard', 'Standard step'],
  ['heavy', 'Heavy step'],
]);

type StepParams = {
  readonly request: unknown;
};

const stepWordOf = ({ request }: StepParams): string | null =>
  STEP_WORDS.get(textField({ source: request, key: 'difficulty' }) ?? '') ?? null;

type Params = {
  readonly delegation: AutoDelegation;
  readonly childAgent: Agent | null;
  readonly isReplaced?: boolean;
  readonly isLeadActive?: boolean;
};

export const delegationCardOf = ({
  delegation,
  childAgent,
  isReplaced = false,
  isLeadActive = false,
}: Params): DelegationCardModel => {
  const role = parseAutoDelegationRole({ role: delegation.role });
  const kind: AgentKind = role === null ? 'generic' : kindForRole({ role });
  const provider = textField({ source: delegation.routing, key: 'provider' });
  const model = textField({ source: delegation.routing, key: 'model' });
  const effort = textField({ source: delegation.routing, key: 'effort' });
  const modelLine = modelLineOf({ provider, model, effort });
  const status = delegationStatusOf({ delegation, isReplaced, isLeadActive });
  const decisionLine =
    textField({ source: delegation.routing, key: 'weight' }) === null
      ? null
      : textField({ source: delegation.routing, key: 'reason' });
  return {
    delegationId: delegation.id,
    childAgentId: delegation.childAgentId,
    role: kind,
    roleLabel: AGENT_KIND_META[kind].noun,
    provider,
    model,
    effort,
    modelLine,
    task: textField({ source: delegation.request, key: 'task' }),
    reason: textField({ source: delegation.request, key: 'reason' }),
    roleReason: textField({ source: delegation.request, key: 'roleReason' }),
    doneWhen: textField({ source: delegation.request, key: 'doneWhen' }),
    modelReason: textField({ source: delegation.routing, key: 'reason' }),
    routingWhy: routingWhyOf({ routing: delegation.routing }),
    stepWord: decisionLine === null ? stepWordOf({ request: delegation.request }) : null,
    decisionLine,
    status,
    isRevision: delegation.reviseOf !== null,
    reviseVersion: delegation.baseRevision === null ? null : delegation.baseRevision + 1,
    isOpen: delegation.state !== 'settled',
    result:
      delegation.state === 'settled'
        ? delegationResultOf({
            result: delegation.result,
            outcome: resultOutcomeOf({ delegation, isReplaced }),
          })
        : null,
  };
};
