import type { DockIntakeDrop } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import type { DrawerRequest } from '../../../store/slices/drawer/state';
import { focusShellPanel } from '../../../shared/shellFocus/focusShellPanel';
import {
  sessionTerminalOwner,
  terminalOwnerKey,
} from '../../../store/slices/terminal/terminalOwner';
import { liveTabAt } from '../../terminal/liveTabAt';
import { terminalTabAt } from '../../terminal/terminalTabAt';
import type { DockCardTool } from './dockCardTool';

type RequestParams = {
  readonly tool: DockCardTool;
};

const drawerRequestOf = ({ tool }: RequestParams): DrawerRequest => {
  if (tool.kind === 'pull-request') {
    return {
      kind: 'pull-request',
      sessionId: tool.sessionId,
      payload: { mountId: tool.mountId },
    };
  }
  const terminalId = terminalTabAt({
    state: useAppStore.getState(),
    sessionId: tool.sessionId,
    cwd: tool.cwd,
  });
  return { kind: 'terminal', sessionId: tool.sessionId, payload: { terminalId } };
};

export const isDockCardOpen = ({ tool }: RequestParams): boolean => {
  const state = useAppStore.getState();
  const open = selectGridTool({ state, kind: tool.kind });
  if (open === null) {
    return false;
  }
  if (open.kind === 'pull-request') {
    return tool.kind === 'pull-request' && open.payload.mountId === tool.mountId;
  }
  if (open.kind === 'terminal' && tool.kind === 'terminal') {
    const owner = sessionTerminalOwner({ sessionId: tool.sessionId });
    const live = liveTabAt({
      tabs: state.terminalTabs[terminalOwnerKey({ owner })] ?? [],
      cwd: tool.cwd,
    });
    return live !== undefined && live.id === open.payload.terminalId;
  }
  return false;
};

type DropParams = RequestParams & DockIntakeDrop;

export const openDockCard = async ({ tool, target }: DropParams): Promise<boolean> => {
  if (target === null) {
    focusShellPanel({ key: tool.kind });
    return true;
  }
  const state = useAppStore.getState();
  return state.openDockTool({
    sessionId: tool.sessionId,
    request: drawerRequestOf({ tool }),
    target,
  });
};
