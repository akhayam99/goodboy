import type { SessionId } from '@goodboy/types';
import { offeredOnly } from '../../../../shared/platform/offeredOnly';
import { RAIL_TOOLS, type SessionTool } from './sessionTools';

type Params = {
  readonly sessionId: SessionId | null;
};

export const railToolsOf = ({ sessionId }: Params): ReadonlyArray<SessionTool> =>
  offeredOnly({ entries: RAIL_TOOLS }).filter((tool) => tool.pane !== 'ask' || sessionId !== null);
