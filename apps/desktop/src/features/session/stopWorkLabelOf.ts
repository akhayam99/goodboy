import type { WorkspaceId } from '@goodboy/types';
import { liveAgentCountIn } from '../../store/runtime/live-work/liveAgentCountIn';
import { liveLeadCountIn } from '../../store/runtime/live-work/liveLeadCountIn';
import { liveSessionIdsOf } from '../../store/runtime/live-work/liveSessionIdsOf';
import { leadsText } from './leadsText';
import { stopAgentsLabelOf } from './stopAgentsLabelOf';

type Params = {
  readonly state: Parameters<typeof liveSessionIdsOf>[0]['state'];
  readonly workspaceId: WorkspaceId | null | undefined;
};

export const stopWorkLabelOf = ({ state, workspaceId }: Params): string | null => {
  const sessionIds = liveSessionIdsOf({ state, workspaceId });
  if (sessionIds.length === 0) {
    return null;
  }
  const count = liveAgentCountIn({ state, sessionIds });
  return count > 0
    ? stopAgentsLabelOf({ count })
    : `Stop ${leadsText({ count: liveLeadCountIn({ state, sessionIds }) })}`;
};
