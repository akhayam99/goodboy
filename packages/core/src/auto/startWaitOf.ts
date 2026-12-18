import type { AutoLevel } from './level';
import { levelGateOf } from './levelGate';
import type { AutoDelegationRole } from './roles';

export type StartWait = 'start' | 'ask';

type Params = Readonly<{
  level: AutoLevel;
  role: AutoDelegationRole;
  isProposal: boolean;
  isQuestion: boolean;
}>;

export const startWaitOf = ({ level, role, isProposal, isQuestion }: Params): StartWait => {
  const job = levelGateOf({
    level,
    decision: { kind: 'permission', action: 'startJob', job: role },
  });
  if (job === 'ask' || isQuestion) {
    return 'ask';
  }
  if (isProposal && levelGateOf({ level, decision: { kind: 'product' } }) !== 'agentOnly') {
    return 'ask';
  }
  return 'start';
};
