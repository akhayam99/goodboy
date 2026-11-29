import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../store';

type Params = {
  readonly entry: ReminderEntry;
};

export const startSessionFromCapture = ({ entry }: Params): void => {
  const state = useAppStore.getState();
  state.patchSessionDraft({
    workspaceId: entry.workspaceId,
    patch: {
      startKind: 'agent',
      startShape: 'autoAgent',
      hasChosenStart: true,
      agentPrompt: entry.text,
    },
  });
  state.openSessionDraft();
};
