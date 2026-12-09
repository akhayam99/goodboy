import { rungForStep } from '@goodboy/core/providers';
import type { AgentRole } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';

type Params = {
  readonly role: AgentRole;
};

export const weightOfRole = ({ role }: Params): WeightClass => {
  const rung = rungForStep({ slot: role, size: null });
  return rung === 'quick' || rung === 'light' ? 'light' : 'standard';
};
