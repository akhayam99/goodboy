import type { DockIntakeDrop } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import { focusShellPanel } from '../../../shared/shellFocus/focusShellPanel';
import type { DockCardTool } from './dockCardTool';

type RequestParams = {
  readonly tool: DockCardTool;
};

export const isDockCardOpen = ({ tool }: RequestParams): boolean => {
  const open = selectGridTool({ state: useAppStore.getState(), kind: tool.kind });
  return open !== null && open.kind === 'pull-request' && open.payload.mountId === tool.mountId;
};

type DropParams = RequestParams & DockIntakeDrop;

export const openDockCard = async ({ tool, target }: DropParams): Promise<boolean> => {
  if (target === null) {
    focusShellPanel({ key: tool.kind });
    return true;
  }
  return useAppStore.getState().openDockTool({
    sessionId: tool.sessionId,
    request: {
      kind: 'pull-request',
      sessionId: tool.sessionId,
      payload: { mountId: tool.mountId },
    },
    target,
  });
};
