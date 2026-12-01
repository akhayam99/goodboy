import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { sessionPlace } from '../../../store/slices/navigation/place';
import type { LensKind } from '../../../store/slices/session-view/types';
import { markBranchWorkReturn } from '../markBranchWorkReturn';

type Params = {
  readonly sessionId: SessionId;
  readonly lens: Extract<LensKind, 'workflows' | 'activity'>;
  readonly groupKey: string;
  readonly mountPath: string | null;
};

export const openBranchWork = ({ sessionId, lens, groupKey, mountPath }: Params): void => {
  useAppStore.getState().navigate({ to: sessionPlace({ sessionId, lens }) });
  markBranchWorkReturn({ groupKey, mountPath });
};
