import type { PaneSide } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { StageViewId } from '../../store/slices/shellStage/stagePlaceIds';
import type { StageOutcome } from '../../store/slices/shellStage/types';
import { openViewBeside } from './openViewBeside';

type Params = {
  readonly sessionId: SessionId;
  readonly side?: PaneSide;
  readonly anchorId?: StageViewId;
};

export const openSessionBeside = ({ sessionId, ...where }: Params): Promise<StageOutcome> =>
  openViewBeside({ viewId: sessionId, ...where });
