import { useCallback, useMemo, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import {
  CHECK_STATE,
  NOTHING_CHANGED,
} from '../../../../../store/slices/notifications/errorRecovery';
import type {
  AutoMergedHoldMessage,
  AutoTreeView,
} from '../../../../../store/slices/auto-view/state';
import { realLeadStartPorts } from '../../../realLeadStartPorts';
import { startLeadFromNotes } from '../../../startLeadFromNotes';
import type { AutoTreeActions } from '../../useAutoTreeActions';
import { putBack } from './putBack';

const WITHDRAW_FAILED = "The message couldn't be taken off this branch.";

const PUT_BACK = 'Your messages are held on this branch again.';

const NOT_PUT_BACK =
  "Your messages were taken off this branch and couldn't be put back. Send them again.";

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
    const taken: Array<AutoMergedHoldMessage> = [];
    try {
      for (const message of carried) {
        const outcome = await actions.withdraw({ view, rowId: message.rowId });
        if (outcome === 'failed') {
          throw new Error(WITHDRAW_FAILED);
        }
        if (outcome === 'withdrawn') {
          taken.push(message);
        }
      }
      if (taken.length === 0) {
        return;
      }
      const started = await startLeadFromNotes({
        sessionId,
        goal: taken.map((message) => message.text).join('\n\n'),
        ports: realLeadStartPorts,
      });
      realLeadStartPorts.openTask({ sessionId: started.sessionId });
    } catch (error) {
      const isPutBack = await putBack({ taken, sessionId, agentId: view.tree.rootAgentId });
      void useAppStore.getState().reportError({
        title: "Couldn't start a new Lead",
        error: new Error(`${formatError(error)} ${isPutBack ? PUT_BACK : NOT_PUT_BACK}`),
        recovery: isPutBack ? NOTHING_CHANGED : CHECK_STATE,
        sessionId,
      });
    } finally {
      setBusy(null);
    }
  }, [actions, carried, sessionId, view]);

  return { busy, canStartNewLead, startNewLead, continueHere };
};
