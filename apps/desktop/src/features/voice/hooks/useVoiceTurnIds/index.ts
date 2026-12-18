import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';

export const useVoiceTurnIds = (): ReadonlyArray<string> =>
  useAppStore(
    useShallow((state) =>
      state.voiceTurnIds.filter((id) => {
        const workspaceId = state.voiceTurns[id]?.workspaceId ?? null;
        return workspaceId === null || workspaceId === state.currentWorkspaceId;
      }),
    ),
  );
