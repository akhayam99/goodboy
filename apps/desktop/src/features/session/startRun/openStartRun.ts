import type { MountId, SessionId, WorkflowId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { sessionPlace } from '../../../store/slices/navigation/place';
import { PLACE_ROWS } from '../../../store/slices/navigation/placeRows';
import { currentStack } from '../../../store/slices/navigation/currentStack';
import { dispatchAfterNavigation } from '../../actions/dispatchAfterNavigation';
import type { StartRunFile } from './startRunFileOf';
import { startRunEventName } from './startRunEventName';
import type { OutsideText } from '../../../store/runtime/outsideText/types';

type Params = {
  readonly sessionId: SessionId;
  readonly text?: string;
  readonly file?: StartRunFile | null;
  readonly mountId?: MountId | null;
  readonly workflowId?: WorkflowId | null;
  readonly outsideTexts?: ReadonlyArray<OutsideText>;
};

export const openStartRun = ({
  sessionId,
  text = '',
  file = null,
  mountId = null,
  workflowId = null,
  outsideTexts = [],
}: Params): void => {
  useAppStore.getState().navigate({ to: sessionPlace({ sessionId, lens: 'workflows' }) });
  const landed = useAppStore.getState();
  const stack = currentStack(landed);
  const kept = stack.entries[stack.index]?.focus.returnRows;
  landed.amendFocus({ patch: { returnRows: { ...kept, [PLACE_ROWS.runsStart]: 'open' } } });
  dispatchAfterNavigation({
    name: startRunEventName({ sessionId }),
    detail: {
      text,
      ...(file !== null && { file }),
      ...(mountId !== null && { mountId }),
      ...(workflowId !== null && { workflowId }),
      ...(outsideTexts.length > 0 && { outsideTexts }),
    },
  });
};
