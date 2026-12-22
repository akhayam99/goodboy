import { parseAutoBlock, parseAutoPlanBlocks } from '../autoBlock';
import { parseDelegateSpec } from '../delegateSpec';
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

const READ_TOOLS: ReadonlySet<string> = new Set(['Read', 'Grep', 'Glob']);
const INVOKE_RE = /<invoke\s+name="([^"]*)"[^>]*>[\s\S]*?<\/invoke>/g;
const CALL_WRAPPER_RE = /<\/?(?:antml:)?function_calls>/g;

type ToolCallsParams = {
  readonly reply: string;
};

type ToolCalls = Readonly<{
  names: ReadonlyArray<string>;
  hasProse: boolean;
}>;

const toolCallsOf = ({ reply }: ToolCallsParams): ToolCalls => {
  const names = [...reply.matchAll(INVOKE_RE)].map((match) => match[1] ?? '');
  const prose = reply.replace(INVOKE_RE, '').replace(CALL_WRAPPER_RE, '').trim();
  return { names, hasProse: prose !== '' };
};

const lastBlockOutcomeOf = ({ reply }: LeadEvalOutcomeParams): LeadEvalOutcome => {
  const calls = toolCallsOf({ reply });
  if (calls.names.length > 0 && !calls.hasProse) {
    const stray = calls.names.filter((name) => !READ_TOOLS.has(name));
    if (stray.length > 0) {
      return {
        ...NO_AGENTS,
        refusals: [`the reply calls ${stray.join(', ')}, which the Lead does not have`],
      };
    }
    return { ...NO_AGENTS, move: 'reads' };
  }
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
  return {
    action: 'delegate',
    agentCount: spec.children.length,
    roles,
    hasPlan: roles.includes('planner'),
    move: runMoveOf({ delegations, generation: 0, userAt: 0 }),
    refusals: refusals.map((refusal) => refusal.message),
    isRefused: false,
  };
};

export const leadEvalOutcomeOf = ({ reply }: LeadEvalOutcomeParams): LeadEvalOutcome => {
  const last = lastBlockOutcomeOf({ reply });
  const earlier = parseAutoPlanBlocks({ text: reply });
  const hasEarlierPlan = earlier.some(
    (outcome) => outcome.kind === 'block' && outcome.block.action === 'plan',
  );
  const invalid = earlier.flatMap((outcome) =>
    outcome.kind === 'invalid' ? [`an earlier plan block is refused: ${outcome.reason}`] : [],
  );
  return {
    ...last,
    hasPlan: last.hasPlan || hasEarlierPlan,
    refusals: [...last.refusals, ...invalid],
  };
};
