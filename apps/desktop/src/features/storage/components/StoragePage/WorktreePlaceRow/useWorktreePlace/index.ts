import { useCallback, useEffect, useRef, useState } from 'react';
import { formatError } from '@goodboy/ui';
import { usePickFolder } from '../../../../../../shared/hooks/usePickFolder';
import { usePressed } from '../../../../../../shared/hooks/usePressed';
import { useAppStore } from '../../../../../../store';
import { READ_FAILED } from '../../../../../../store/slices/notifications/errorRecovery';
import { readWorktreePlace, type WorktreePlace } from '../../../../../worktree/worktreePlace';
import { SETTING_WORKTREE_PLACES } from '../../../../../worktree/worktreePlacesValue';

type SaveParams = {
  readonly path: string | null;
};

type WorktreePlaceControl = {
  readonly place: WorktreePlace | null;
  readonly error: string | null;
  readonly isChanging: boolean;
  readonly change: () => Promise<void>;
  readonly reset: () => Promise<void>;
};

export const useWorktreePlace = (): WorktreePlaceControl => {
  const changeWorktreePlace = useAppStore((state) => state.changeWorktreePlace);
  const reportError = useAppStore((state) => state.reportError);
  const saved = useAppStore((state) => state.settings[SETTING_WORKTREE_PLACES]);
  const pickFolder = usePickFolder();
  const { pressedKey, press } = usePressed();
  const [place, setPlace] = useState<WorktreePlace | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    latest.current += 1;
    const mine = latest.current;
    readWorktreePlace()
      .then((found) => {
        if (latest.current === mine) {
          setPlace(found);
        }
      })
      .catch((failure: unknown) => {
        if (latest.current === mine) {
          void reportError({
            recovery: READ_FAILED,
            title: "Couldn't read the folder for new worktrees",
            error: failure,
          });
        }
      });
    return () => {
      latest.current += 1;
    };
  }, [reportError, saved]);

  const save = useCallback(
    async ({ path }: SaveParams): Promise<void> => {
      setError(null);
      try {
        const found = await changeWorktreePlace({ path });
        latest.current += 1;
        setPlace(found);
      } catch (failure) {
        setError(formatError(failure));
      }
    },
    [changeWorktreePlace],
  );

  const change = useCallback(
    () =>
      press({
        key: 'change',
        task: async () => {
          const picked = await pickFolder();
          if (picked !== null) {
            await save({ path: picked });
          }
        },
      }),
    [pickFolder, press, save],
  );
  const reset = useCallback(
    () => press({ key: 'reset', task: () => save({ path: null }) }),
    [press, save],
  );

  return { place, error, isChanging: pressedKey === 'change', change, reset };
};
