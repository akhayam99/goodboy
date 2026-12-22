import { useCallback, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { NOTHING_CHANGED } from '../../../../../store/slices/notifications/errorRecovery';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { realLeadStartPorts } from '../../../realLeadStartPorts';
import { startLeadFromNotes } from '../../../startLeadFromNotes';
import type { AutoTreeActions } from '../../useAutoTreeActions';

type Params = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly actions: AutoTreeActions;
};

export type MergedHoldBusy = 'start' | 'continue' | null;

export type MergedHoldActions = Readonly<{
  busy: MergedHoldBusy;
  startNewLead: () => Promise<void>;
  continueHere: () => Promise<void>;
}>;

export const useMergedHoldActions = ({ sessionId, view, actions }: Params): MergedHoldActions => {
  const loadAutoTrees = useAppStore((state) => state.loadAutoTrees);
  const [busy, setBusy] = useState<MergedHoldBusy>(null);
  const hold = view.mergedHold ?? null;

  const continueHere = useCallback(async (): Promise<void> => {
    if (hold === null) {
      return;
    }
    setBusy('continue');
    try {
      await actions.sendNow({ view, rowId: hold.rowId });
      await loadAutoTrees({ sessionId });
    } finally {
      setBusy(null);
    }
  }, [actions, hold, loadAutoTrees, sessionId, view]);

  const startNewLead = useCallback(async (): Promise<void> => {
    if (hold === null) {
      return;
    }
    setBusy('start');
    try {
      const started = await startLeadFromNotes({
        sessionId,
        goal: hold.text,
        ports: realLeadStartPorts,
      });
      const outcome = await actions.withdraw({ view, rowId: hold.rowId });
      if (outcome !== 'failed') {
        realLeadStartPorts.openTask({ sessionId: started.sessionId });
      }
    } catch (error) {
      void useAppStore.getState().reportError({
        title: "Couldn't start a new Lead",
        error,
        recovery: NOTHING_CHANGED,
        sessionId,
      });
    } finally {
      setBusy(null);
    }
  }, [actions, hold, sessionId, view]);

  return { busy, startNewLead, continueHere };
};
