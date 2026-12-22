import { useCallback, useMemo, useState } from 'react';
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
  canStartNewLead: boolean;
  startNewLead: () => Promise<void>;
  continueHere: () => Promise<void>;
}>;

export const useMergedHoldActions = ({ sessionId, view, actions }: Params): MergedHoldActions => {
  const loadAutoTrees = useAppStore((state) => state.loadAutoTrees);
  const [busy, setBusy] = useState<MergedHoldBusy>(null);
  const hold = view.mergedHold ?? null;
  const messages = useMemo(() => hold?.messages ?? [], [hold]);
  const carried = useMemo(() => messages.filter((message) => !message.hasAttachments), [messages]);
  const canStartNewLead = carried.length > 0;

  const continueHere = useCallback(async (): Promise<void> => {
    const oldest = messages[0];
    if (oldest === undefined) {
      return;
    }
    setBusy('continue');
    try {
      await actions.sendNow({ view, rowId: oldest.rowId });
      await loadAutoTrees({ sessionId });
    } finally {
      setBusy(null);
    }
  }, [actions, loadAutoTrees, messages, sessionId, view]);

  const startNewLead = useCallback(async (): Promise<void> => {
    if (carried.length === 0) {
      return;
    }
    setBusy('start');
    try {
      const started = await startLeadFromNotes({
        sessionId,
        goal: carried.map((message) => message.text).join('\n\n'),
        ports: realLeadStartPorts,
      });
      for (const message of carried) {
        await actions.withdraw({ view, rowId: message.rowId });
      }
      realLeadStartPorts.openTask({ sessionId: started.sessionId });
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
  }, [actions, carried, sessionId, view]);

  return { busy, canStartNewLead, startNewLead, continueHere };
};
