import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';

export const useSpokenIds = (): ReadonlyArray<string> =>
  useAppStore(
    useShallow((state) => {
      const workspaceId = voiceWorkspaceOf({ state });
      return state.voiceSpoken
        .filter((spoken) => spoken.workspaceId === workspaceId)
        .map((spoken) => spoken.id);
    }),
  );
