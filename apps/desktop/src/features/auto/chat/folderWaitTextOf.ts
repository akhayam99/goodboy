import type { AutoDelegation } from '@goodboy/db';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { agentAddressOf } from '../graph/agentAddressOf';
import type { RunGraph } from '../graph/runGraphTypes';
import { folderWaitOf } from '../folderWaitOf';
import { delegationNounOf } from '../delegationNounOf';

type Params = {
  readonly delegation: AutoDelegation;
  readonly view: Pick<AutoTreeView, 'delegations' | 'preparingMountIds'>;
  readonly graph?: RunGraph | null;
};

export const folderWaitTextOf = ({ delegation, view, graph = null }: Params): string | null => {
  const wait = folderWaitOf({ delegation, view });
  if (wait === null) {
    return null;
  }
  if (wait.kind === 'preparing') {
    return 'Preparing its folder';
  }
  const address =
    graph === null ? null : agentAddressOf({ graph, agentId: wait.holder.childAgentId });
  const name = address?.label ?? `the ${delegationNounOf({ role: wait.holder.role })}`;
  return `Folder in use by ${name}`;
};
