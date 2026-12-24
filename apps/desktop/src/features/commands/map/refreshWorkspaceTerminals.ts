import type { ActionEnv } from '../../actions/types';
import { dockTerminalsInState } from '../../terminal/dockTerminalsInState';
import { refreshTerminalFacts } from '../../terminal/refreshTerminalFacts';

type Params = {
  readonly env: ActionEnv;
};

export const refreshWorkspaceTerminals = async ({ env }: Params): Promise<void> => {
  const state = env.getState();
  const workspaceId = state.currentWorkspaceId;
  if (workspaceId === null) {
    return;
  }
  await refreshTerminalFacts({
    terminalIds: dockTerminalsInState({ state, workspaceId }).map((item) => item.tab.id),
  });
};
