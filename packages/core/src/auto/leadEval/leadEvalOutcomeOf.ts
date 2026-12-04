import { parseAutoBlock } from '../autoBlock';
import { parseDelegateSpec } from '../delegateSpec';
import { isAutoWriterRole, type AutoDelegationRole } from '../roles';

export type LeadEvalOutcome = Readonly<{
  action: string | null;
  agentCount: number;
  roles: ReadonlyArray<AutoDelegationRole | null>;
  hasPlan: boolean;
  hasWriter: boolean;
  isAllLight: boolean;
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
  hasWriter: false,
  isAllLight: false,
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
  if (parsed.block.action !== 'delegate') {
    return { ...NO_AGENTS, action: parsed.block.action };
  }
  const spec = parseDelegateSpec({ text: parsed.block.spec });
  if (spec.kind === 'refused') {
    return { ...NO_AGENTS, action: 'delegate', isRefused: true };
  }
  const roles = spec.children.map((child) => child.role);
  return {
    action: 'delegate',
    agentCount: spec.children.length,
    roles,
    hasPlan: roles.includes('planner'),
    hasWriter: roles.some((role) => role !== null && isAutoWriterRole({ role })),
    isAllLight:
      spec.children.length > 0 && spec.children.every((child) => child.difficulty === 'light'),
    isRefused: false,
  };
};
