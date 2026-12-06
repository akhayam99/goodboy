import type { DockIntakeDrop } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import type { DrawerRequest } from '../../../store/slices/drawer/state';
import { focusShellPanel } from '../../../shared/shellFocus/focusShellPanel';
import { nextTerminalOrdinal } from '../../../store/slices/terminal/nextTerminalOrdinal';
import {
  sessionTerminalOwner,
  terminalOwnerKey,
  terminalTabIdOf,
} from '../../../store/slices/terminal/terminalOwner';
import { liveTabAt } from '../../terminal/liveTabAt';
import type { DockCardTool } from './dockCardTool';

type RequestParams = {
  readonly tool: DockCardTool;
};

type PlannedOpen = {
  readonly request: DrawerRequest;
  readonly afterOpen: () => void;
};

const plannedOpenOf = ({ tool }: RequestParams): PlannedOpen => {
  if (tool.kind === 'pull-request') {
    return {
      request: {
        kind: 'pull-request',
        sessionId: tool.sessionId,
        payload: { mountId: tool.mountId },
      },
      afterOpen: () => undefined,
    };
  }
  const state = useAppStore.getState();
  const owner = sessionTerminalOwner({ sessionId: tool.sessionId });
  const key = terminalOwnerKey({ owner });
  const tabs = state.terminalTabs[key] ?? [];
  const reusable = liveTabAt({ tabs, cwd: tool.cwd });
  const ordinal = nextTerminalOrdinal({ tabs, saved: state.terminalOrdinals[key] });
  const terminalId = reusable?.id ?? terminalTabIdOf({ owner, ordinal });
  return {
    request: { kind: 'terminal', sessionId: tool.sessionId, payload: { terminalId } },
    afterOpen: () => {
      const current = useAppStore.getState();
      if (reusable === undefined) {
        current.addTerminalTab({ owner, cwd: tool.cwd, ordinal });
      }
      current.rememberTerminalScope({ sessionId: tool.sessionId, cwd: tool.cwd });
    },
  };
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
  const planned = plannedOpenOf({ tool });
  const isOpened = await useAppStore.getState().openDockTool({
    sessionId: tool.sessionId,
    request: planned.request,
    target,
  });
  if (isOpened) {
    planned.afterOpen();
  }
  return isOpened;
};
