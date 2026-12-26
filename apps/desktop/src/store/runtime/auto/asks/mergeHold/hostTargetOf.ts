import type { SessionId } from '@goodboy/types';
import type { AutoMergeTargetParams } from '../../ports';
import type { MergeHold } from './mergeHoldsOf';

type Params = {
  readonly hold: Pick<MergeHold, 'sessionId' | 'mountId' | 'number' | 'record' | 'delegation'>;
  readonly via?: Readonly<{ sessionId: SessionId; mountId: string }>;
};

export const hostTargetOf = ({ hold, via = hold }: Params): AutoMergeTargetParams => {
  const projectId = hold.delegation.target['projectId'];
  return {
    sessionId: via.sessionId,
    mountId: via.mountId,
    number: hold.number,
    projectId: typeof projectId === 'string' ? projectId : null,
    url: hold.record.url,
  };
};
