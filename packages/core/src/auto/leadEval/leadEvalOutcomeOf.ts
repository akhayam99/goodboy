import { parseAutoBlock } from '../autoBlock';
import { parseDelegateSpec } from '../delegateSpec';
import { roleFitOf, roleNarrowerMessage } from '../roleFit';
import { floorRefusalsOf, runMoveOf, type MoveDelegation } from '../runMoveOf';
import type { AutoDelegationRole } from '../roles';
import type { LeadEvalRunMove } from './leadEvalScenarios';

export type LeadEvalOutcome = Readonly<{
  action: string | null;
  agentCount: number;
  roles: ReadonlyArray<AutoDelegationRole | null>;
  hasPlan: boolean;
  move: LeadEvalRunMove;
  refusals: ReadonlyArray<string>;
  isRefused: boolean;
}>;

type LeadEvalOutcomeParams = {
  readonly reply: string;
};

const NO_AGENTS: LeadEvalOutcome = {
  action: null,
  agentCount: 0,
  roles: [],
  hasPlan: false,
  move: 'answer',
  refusals: [],
  isRefused: false,
};

export const leadEvalOutcomeOf = ({ reply }: LeadEvalOutcomeParams): LeadEvalOutcome => {
  const parsed = parseAutoBlock({ text: reply });
  if (parsed.kind === 'invalid') {
    return { ...NO_AGENTS, isRefused: true };
  }
  if (parsed.kind === 'none') {
    return NO_AGENTS;
  }
  if (parsed.block.action === 'edit') {
    return { ...NO_AGENTS, action: 'edit', move: 'solo' };
  }
  if (parsed.block.action !== 'delegate') {
    return { ...NO_AGENTS, action: parsed.block.action, hasPlan: parsed.block.action === 'plan' };
  }
  const spec = parseDelegateSpec({ text: parsed.block.spec });
  if (spec.kind === 'refused') {
    return { ...NO_AGENTS, action: 'delegate', isRefused: true };
  }
  const roles = spec.children.map((child) => child.role);
  const delegations: ReadonlyArray<MoveDelegation> = spec.children.map((child, index) => ({
    id: `d${index}`,
    generation: 0,
    batchId: 'b0',
    retryOf: null,
    state: 'running',
    createdAt: 0,
    settledAt: null,
    role: child.role ?? 'implementer',
    outcome: null,
    request: {
      ...(child.difficulty === null ? {} : { difficulty: child.difficulty }),
      ...(child.publish === null ? {} : { publish: child.publish }),
    },
  }));
  const refusals = floorRefusalsOf({
    children: spec.children.map((child) => ({
      role: child.role,
      difficulty: child.difficulty,
      isPublishing: child.publish !== null,
      isRetry: child.retryOf !== null || child.revises !== null,
    })),
  });
  const narrower = spec.children.flatMap((child) => {
    if (child.role !== 'implementer' || child.retryOf !== null || child.revises !== null) {
      return [];
    }
    if (child.roleReason !== null) {
      return [];
    }
    const fit = roleFitOf({ title: child.title, task: child.task });
    if (fit === null || fit === 'implementer') {
      return [];
    }
    return [roleNarrowerMessage({ fit, chosen: 'implementer' })];
  });
  return {
    action: 'delegate',
    agentCount: spec.children.length,
    roles,
    hasPlan: roles.includes('planner'),
    move: runMoveOf({ delegations, generation: 0 }),
    refusals: [...refusals.map((refusal) => refusal.message), ...narrower],
    isRefused: false,
  };
};
