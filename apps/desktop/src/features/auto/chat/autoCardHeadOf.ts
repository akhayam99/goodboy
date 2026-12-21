import { isAutoWriterRole, parseAutoDelegationRole } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { NAMES } from '../../../shared/utils/names';
import type { AgentRowState } from './agentRowStateOf';

export type AutoCardHead = Readonly<{
  name: string;
  meta: string;
  word: string;
  isWordShown: boolean;
  isOpen: boolean;
}>;

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly states: ReadonlyArray<AgentRowState>;
  readonly isLeadActive?: boolean;
};

type WordParams = {
  readonly states: ReadonlyArray<AgentRowState>;
  readonly isOpen: boolean;
  readonly isLeadActive: boolean;
};

const headWordOf = ({ states, isOpen, isLeadActive }: WordParams): string => {
  if (states.includes('needsYou')) {
    return NAMES.needsYou;
  }
  if (isOpen || states.includes('leadHandling')) {
    return 'Running';
  }
  if (states.includes('failed') && !isLeadActive) {
    return NAMES.failed;
  }
  if (states.includes('stopped')) {
    return NAMES.stopped;
  }
  return NAMES.done;
};

export const autoCardHeadOf = ({
  delegations,
  states,
  isLeadActive = false,
}: Params): AutoCardHead => {
  const roles = delegations.map((delegation) => parseAutoDelegationRole({ role: delegation.role }));
  const isPlanning = roles.length > 0 && roles.every((role) => role === 'planner');
  const isBuilding = roles.some((role) => role !== null && isAutoWriterRole({ role }));
  const isOpen = delegations.some((delegation) => delegation.state !== 'settled');
  const count = delegations.filter((_, index) => states[index] !== 'retried').length;
  const word = headWordOf({ states, isOpen, isLeadActive });
  return {
    name: isPlanning ? 'Plan' : isBuilding ? 'Build' : 'Review',
    meta: count === 1 ? '1 agent' : `${count} agents`,
    word,
    isWordShown: count > 1 && word !== NAMES.done,
    isOpen,
  };
};
