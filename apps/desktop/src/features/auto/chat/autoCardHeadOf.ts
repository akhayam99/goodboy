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
};

type WordParams = {
  readonly states: ReadonlyArray<AgentRowState>;
  readonly isOpen: boolean;
};

const headWordOf = ({ states, isOpen }: WordParams): string => {
  if (states.includes('needsYou')) {
    return NAMES.needsYou;
  }
  if (states.includes('failed')) {
    return NAMES.failed;
  }
  if (isOpen) {
    return 'Running';
  }
  if (states.includes('stopped')) {
    return NAMES.stopped;
  }
  return NAMES.done;
};

export const autoCardHeadOf = ({ delegations, states }: Params): AutoCardHead => {
  const roles = delegations.map((delegation) => parseAutoDelegationRole({ role: delegation.role }));
  const isPlanning = roles.length > 0 && roles.every((role) => role === 'planner');
  const isBuilding = roles.some((role) => role !== null && isAutoWriterRole({ role }));
  const isOpen = delegations.some((delegation) => delegation.state !== 'settled');
  const count = delegations.length;
  const word = headWordOf({ states, isOpen });
  return {
    name: isPlanning ? 'Plan' : isBuilding ? 'Build' : 'Review',
    meta: count === 1 ? '1 agent' : `${count} agents`,
    word,
    isWordShown: count > 1 && word !== NAMES.done,
    isOpen,
  };
};
