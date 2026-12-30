import type { AppStore } from '../../store/store';

type Params = {
  readonly state: AppStore;
};

export const pageKeyOf = ({ state }: Params): string => {
  const sessionId = state.currentSessionId;
  return JSON.stringify([
    state.currentWorkspaceId,
    sessionId,
    sessionId === null ? null : (state.activeLens[sessionId] ?? null),
    sessionId === null ? null : (state.selectedAgentId[sessionId] ?? null),
    state.appStudio,
  ]);
};
