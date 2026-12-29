import type { SessionId } from '@goodboy/types';
import { isWindows } from '../../../../shared/platform/isWindows';
import { RAIL_TOOLS, type SessionTool } from './sessionTools';

type Params = {
  readonly sessionId: SessionId | null;
};

export const railToolsOf = ({ sessionId }: Params): ReadonlyArray<SessionTool> =>
  RAIL_TOOLS.filter(
    (tool) =>
      (tool.pane !== 'ask' || sessionId !== null) && (tool.pane !== 'browser' || !isWindows()),
  );
