import { useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { ProjectId } from '@goodboy/types';
import { useAppStore } from '../../../../store';

type Params = {
  readonly projectId: ProjectId;
};

type RunParams = {
  readonly task: () => Promise<unknown>;
};

export type ChooseFolderModel = {
  readonly isMissing: boolean;
  readonly canUndo: boolean;
  readonly isBusy: boolean;
  readonly error: string | null;
  readonly choose: () => void;
  readonly undo: () => void;
};

export const useChooseFolder = ({ projectId }: Params): ChooseFolderModel => {
  const isMissing = useAppStore((state) => state.folderPresence[projectId] === 'missing');
  const canUndo = useAppStore((state) =>
    state.projectRelocationCompleted.some((entry) => entry.projectId === projectId),
  );
  const undoError = useAppStore((state) =>
    state.projectRelocationCompleted.some((entry) => entry.projectId === projectId)
      ? state.projectRelocationError
      : null,
  );
  const chooseProjectFolder = useAppStore((state) => state.chooseProjectFolder);
  const undoRelocation = useAppStore((state) => state.undoRelocation);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async ({ task }: RunParams): Promise<void> => {
    setIsBusy(true);
    setError(null);
    try {
      await task();
    } catch (cause) {
      setError(formatError(cause));
    } finally {
      setIsBusy(false);
    }
  };

  return {
    isMissing,
    canUndo,
    isBusy,
    error: error ?? undoError,
    choose: () => void run({ task: () => chooseProjectFolder({ projectId }) }),
    undo: () => void run({ task: () => undoRelocation() }),
  };
};
