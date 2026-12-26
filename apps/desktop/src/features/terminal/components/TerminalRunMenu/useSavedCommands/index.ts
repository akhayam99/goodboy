import { useCallback, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useToast } from '../../../../../shared/components/Toast';
import { useAppStore } from '../../../../../store';
import type { RunMenuRow } from '../../../runMenuGroupsOf';
import type { CommandDraft } from '../SaveCommand';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type RowParams = {
  readonly row: RunMenuRow;
};

export type SavedCommands = {
  readonly draft: CommandDraft | null;
  readonly startNew: () => void;
  readonly stop: () => void;
  readonly edit: (params: RowParams) => void;
  readonly remove: (params: RowParams) => void;
};

export const useSavedCommands = ({ workspaceId }: Params): SavedCommands => {
  const [draft, setDraft] = useState<CommandDraft | null>(null);
  const deleteScript = useAppStore((state) => state.deleteScript);
  const { showToast } = useToast();

  const remove = ({ row }: RowParams): void => {
    const { savedId, name } = row.script;
    if (savedId === null) {
      return;
    }
    const kept = (useAppStore.getState().projectScripts[workspaceId] ?? []).find(
      (script) => script.id === savedId,
    );
    const forget = async (): Promise<void> => {
      await deleteScript(savedId, workspaceId);
      if (kept === undefined) {
        return;
      }
      useAppStore.getState().undoable({
        showToast,
        message: `Deleted ${name}.`,
        undo: () => useAppStore.getState().restoreScript({ workspaceId, script: kept }),
      });
    };
    forget().catch((failure: unknown) =>
      showToast({
        kind: 'warning',
        title: `Couldn't delete ${name}`,
        message: `${formatError(failure)} The command is still saved.`,
        persist: true,
        action: { label: 'Retry', onClick: () => remove({ row }) },
      }),
    );
  };

  const stop = useCallback(() => setDraft(null), []);

  return {
    draft,
    startNew: () => setDraft({ id: null, name: '', body: '' }),
    stop,
    edit: ({ row }) => {
      const { savedId, name, body } = row.script;
      if (savedId !== null) {
        setDraft({ id: savedId, name, body });
      }
    },
    remove,
  };
};
