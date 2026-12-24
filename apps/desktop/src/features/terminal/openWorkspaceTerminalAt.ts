import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import {
  terminalOwnerKey,
  workspaceTerminalOwner,
} from '../../store/slices/terminal/terminalOwner';
import { liveTabAt } from './liveTabAt';

type Params = {
  readonly state: Pick<
    AppStore,
    'addTerminalTab' | 'openDrawer' | 'setActiveTerminalTab' | 'setTerminalPrefill' | 'terminalTabs'
  >;
  readonly workspaceId: WorkspaceId;
  readonly cwd: string | null;
  readonly isFresh: boolean;
  readonly prefill?: string;
};

export const openWorkspaceTerminalAt = ({
  state,
  workspaceId,
  cwd,
  isFresh,
  prefill,
}: Params): string => {
  const owner = workspaceTerminalOwner({ workspaceId });
  const reusable =
    isFresh || prefill !== undefined
      ? undefined
      : liveTabAt({ tabs: state.terminalTabs[terminalOwnerKey({ owner })] ?? [], cwd });
  const terminalId = reusable?.id ?? state.addTerminalTab({ owner, cwd });
  if (reusable !== undefined) {
    state.setActiveTerminalTab({ owner, tabId: terminalId });
  }
  if (prefill !== undefined) {
    state.setTerminalPrefill({ owner, tabId: terminalId, prefill });
  }
  state.openDrawer({ kind: 'terminal', sessionId: null, payload: { terminalId } });
  return terminalId;
};
