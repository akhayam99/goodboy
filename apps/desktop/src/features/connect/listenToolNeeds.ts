import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { IntegrationGlyphProvider } from '../../shared/components/IntegrationGlyph';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';
import { useAppStore } from '../../store/store';
import { isToolConnected } from './isToolConnected';

type NeedEvent = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
  readonly tool: IntegrationGlyphProvider;
  readonly isReading: boolean;
};

type SettledEvent = {
  readonly ids: ReadonlyArray<string>;
};

export const listenToolNeeds = async (): Promise<UnlistenFn> => {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  const stopNeeds = await listen<NeedEvent>('query-bridge://tool-need', ({ payload }) => {
    const { id, sessionId, workspaceId, tool, isReading } = payload;
    const state = useAppStore.getState();
    state.addToolNeed({ sessionId, need: { tool, workspaceId, isReading, ids: [id] } });
    if (isToolConnected({ state, workspaceId, tool })) {
      void state.meetToolNeeds({ workspaceId, tool });
    }
  });
  const stopSettled = await listen<SettledEvent>(
    'query-bridge://tool-need-settled',
    ({ payload }) => useAppStore.getState().dropToolNeedIds({ ids: payload.ids }),
  );
  return () => {
    stopNeeds();
    stopSettled();
  };
};
