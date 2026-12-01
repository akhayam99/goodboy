import type { MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { lensPlace } from '../../../store/slices/navigation/canonicalLocation';
import { dispatchAfterNavigation } from '../../actions/dispatchAfterNavigation';
import type { StartRunFile } from './startRunFileOf';
import { startRunEventName } from './startRunEventName';

type Params = {
  readonly sessionId: SessionId;
  readonly text?: string;
  readonly file?: StartRunFile | null;
  readonly mountId?: MountId | null;
};

export const openStartRun = ({
  sessionId,
  text = '',
  file = null,
  mountId = null,
}: Params): void => {
  const state = useAppStore.getState();
  state.navigate({ to: lensPlace({ state, sessionId, lens: 'workflows' }) });
  dispatchAfterNavigation({
    name: startRunEventName({ sessionId }),
    detail: {
      text,
      ...(file !== null && { file }),
      ...(mountId !== null && { mountId }),
    },
  });
};
