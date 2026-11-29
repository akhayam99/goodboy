import { useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { ReminderId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { useNow } from '../../../../../shared/hooks/useNow';
import { captureDoneSinceOf } from '../../../../capture/captureDoneSinceOf';
import { dayStartOf } from '../../../dayStartOf';
import { isTriggerHeld } from '../../isTriggerHeld';
import { useCallEndEvents } from '../useCallEndEvents';

type Params = Record<never, never>;

const TRIGGER_CLOCK_MS = 30_000;

export const useReminderTriggers = ({}: Params): void => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const workspaceIds = useAppStore(
    useShallow((state) => state.workspaces.map((workspace) => workspace.id)),
  );
  const now = useNow(TRIGGER_CLOCK_MS);
  const today = dayStartOf({ at: now });
  const attempted = useRef(new Set<ReminderId>());
  const callEvents = useCallEndEvents({ workspaceId, today });

  useEffect(() => {
    attempted.current.clear();
  }, [workspaceId]);

  useEffect(() => {
    const doneSince = captureDoneSinceOf({ now });
    for (const id of workspaceIds) {
      void useAppStore.getState().loadCaptureEntries({ workspaceId: id, doneSince });
    }
  }, [workspaceIds, now]);

  const held = useAppStore(
    useShallow((state) =>
      workspaceId === null
        ? EMPTY_ARRAY
        : state.captureEntries
            .filter(
              (reminder) =>
                reminder.workspaceId === workspaceId &&
                isTriggerHeld({ state, reminder, callEvents, now }),
            )
            .map((reminder) => reminder.id),
    ),
  );

  useEffect(() => {
    if (workspaceId === null) {
      return;
    }
    for (const entryId of held) {
      if (attempted.current.has(entryId)) {
        continue;
      }
      attempted.current.add(entryId);
      void useAppStore.getState().fireCapture({ workspaceId, entryId, firedAt: now });
    }
  }, [held, workspaceId, now]);
};
