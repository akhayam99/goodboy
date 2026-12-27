import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../store';
import { noteFullOf } from './noteFullOf';

type Params = {
  readonly entry: ReminderEntry;
};

export const startSessionFromCapture = ({ entry }: Params): void => {
  const state = useAppStore.getState();
  state.patchSessionDraft({
    workspaceId: entry.workspaceId,
    patch: {
      startKind: 'auto',
      startShape: 'autoAgent',
      hasChosenStart: true,
      workflowGoal: noteFullOf({ words: entry }),
    },
  });
  state.openSessionDraft();
};
