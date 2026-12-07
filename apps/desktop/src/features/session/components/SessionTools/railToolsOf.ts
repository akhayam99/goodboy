import { isWindows } from '../../../../shared/platform/isWindows';
import { RAIL_TOOLS, type SessionTool } from './sessionTools';

export const railToolsOf = (): ReadonlyArray<SessionTool> =>
  isWindows() ? RAIL_TOOLS.filter((tool) => tool.pane !== 'browser') : RAIL_TOOLS;
