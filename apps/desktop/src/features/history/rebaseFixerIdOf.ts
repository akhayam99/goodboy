import type { AgentId } from '@goodboy/types';
import type { PushFixState } from '../../store/slices/history/pushFix/pushFixStateOf';
import type { RebaseJobState } from './rebaseJob';

type Params = {
  readonly state: RebaseJobState;
  readonly boundAgentId: AgentId | null;
  readonly fix: PushFixState;
  readonly isBranchFix: boolean;
};

export const rebaseFixerIdOf = ({
  state,
  boundAgentId,
  fix,
  isBranchFix,
}: Params): AgentId | null => {
  if (state === 'fixing-push') {
    return boundAgentId;
  }
  return state === 'push-failed' && fix.kind === 'working' && !isBranchFix ? fix.agentId : null;
};
