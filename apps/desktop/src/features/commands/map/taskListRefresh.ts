import type { WorkspaceId } from '@goodboy/types';
import { openDestination } from '../../../shared/navigation/openDestination';
import { refetchInbox } from '../../inbox/refetchInbox';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type RefreshArgs = {
  readonly workspace?: WorkspaceId;
};

export const TASK_LIST_REFRESH: AnyVoiceCommand = commandFromStoreWrite<RefreshArgs>({
  command: {
    id: 'taskList.refresh',
    area: 'tasks',
    page: { place: 'inbox' },
    args: { workspace: { kind: 'workspace', isOptional: true } },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['aggiorna le task', 'ricarica le task'],
      en: ['refresh the tasks', 'reload the tasks'],
      es: ['actualiza las tareas'],
      fr: ['actualise les tâches'],
      de: ['aktualisier die Aufgaben'],
    },
    pre: ({ args, state }) =>
      (args.workspace ?? state.currentWorkspaceId) === null
        ? { reason: 'Open a workspace first.' }
        : null,
    describe: () => 'Refresh the tasks',
    run: async ({ args, env }) => {
      const workspaceId = args.workspace ?? env.getState().currentWorkspaceId;
      if (workspaceId === null) {
        return { isOk: false, reason: 'Open a workspace first.' };
      }
      if (!refetchInbox({ workspaceId })) {
        openDestination({ id: 'inbox' });
      }
      return { isOk: true, touched: [{ kind: 'place', id: 'inbox' }] };
    },
  },
});
