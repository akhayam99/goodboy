import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { formatError } from '@goodboy/ui';
import type { AgentId, Session, TurnProviderOverride } from '@goodboy/types';
import { resolveStoredModelSelection } from '@goodboy/core/providers';
import { useAppStore } from '../../../../../../store';
import { useLastWords } from '../../../../../../shared/hooks/useLastWords';
import { restoreDraftOnFailedSend } from '../../../../../../shared/utils/restoreDraftOnFailedSend';
import {
  toStoredAttachment,
  type PendingAttachment,
} from '../../../../../attachments/pendingAttachment';
import { restoreFailedAttachments } from './restoreFailedAttachments';
import type { QueuedTurn } from '../../lib';
import type { useRightSizeNudge } from '../useRightSizeNudge';
import type { useTurnDispatch } from '../useTurnDispatch';
import type { useTurnRouting } from '../../../../../../shared/hooks/useTurnRouting';

export type RunningDelivery = 'queue' | 'now';

export type SendWith = (params: {
  readonly content: string;
  readonly atts: ReadonlyArray<PendingAttachment>;
  readonly modelOverrideId: string | null;
  readonly force?: boolean;
  readonly delivery?: RunningDelivery;
}) => Promise<void>;

type Params = {
  readonly session: Session;
  readonly providerDisconnected: boolean;
  readonly selectedAgentId: AgentId | null;
  readonly isRunning: boolean;
  readonly value: string;
  readonly setValue: (next: string) => void;
  readonly attachments: ReadonlyArray<PendingAttachment>;
  readonly setAttachments: Dispatch<SetStateAction<ReadonlyArray<PendingAttachment>>>;
  readonly routing: ReturnType<typeof useTurnRouting>;
  readonly dispatch: ReturnType<typeof useTurnDispatch>;
  readonly rightSize: ReturnType<typeof useRightSizeNudge>;
  readonly enqueue: (turn: QueuedTurn) => void;
  readonly sendNow: (turn: QueuedTurn) => void;
};

export const useComposerSend = ({
  session,
  providerDisconnected,
  selectedAgentId,
  isRunning,
  value,
  setValue,
  attachments,
  setAttachments,
  routing,
  dispatch,
  rightSize,
  enqueue,
  sendNow,
}: Params) => {
  const sendWith = useCallback<SendWith>(
    async ({ content, atts, modelOverrideId, force = false, delivery = 'queue' }) => {
      const override: TurnProviderOverride | undefined = routing.allowOverride
        ? modelOverrideId == null
          ? routing.routingOverride
          : {
              providerId: routing.effectiveProvider,
              model: modelOverrideId,
              selection: resolveStoredModelSelection({
                provider: routing.effectiveProvider,
                id: modelOverrideId,
                effort: routing.effectiveEffort,
              }).selection,
            }
        : undefined;
      if (selectedAgentId == null) {
        return;
      }
      const putBack = (): void => {
        const current = useAppStore.getState().agentDraft[selectedAgentId] ?? '';
        setValue(restoreDraftOnFailedSend({ sent: content, current }));
        restoreFailedAttachments({ agentId: selectedAgentId, sent: atts, setAttachments });
      };

      if (isRunning) {
        let stored: QueuedTurn['attachments'];
        try {
          stored = await Promise.all(atts.map(toStoredAttachment));
        } catch (cause) {
          dispatch.setError(formatError(cause));
          putBack();
          return;
        }
        const turn = {
          id: crypto.randomUUID(),
          agentId: selectedAgentId,
          content,
          attachments: stored,
          override,
        };
        if (delivery === 'now') {
          sendNow(turn);
          return;
        }
        enqueue(turn);
        return;
      }

      const outcome = await dispatch.dispatchTurn({
        content,
        atts,
        override,
        agentId: selectedAgentId,
        draftAgentId: selectedAgentId,
        force,
      });
      if (outcome !== 'unwritten') {
        return;
      }
      putBack();
    },
    [
      routing.allowOverride,
      routing.effectiveProvider,
      routing.effectiveEffort,
      routing.routingOverride,
      isRunning,
      selectedAgentId,
      enqueue,
      sendNow,
      dispatch.dispatchTurn,
      dispatch.setError,
      setValue,
      setAttachments,
    ],
  );

  const submitDraft = async ({
    force,
    delivery = 'queue',
  }: {
    readonly force: boolean;
    readonly delivery?: RunningDelivery;
  }) => {
    const content = value.trim();
    const atts = attachments;
    if ((!content && atts.length === 0) || providerDisconnected || session.archivedAt != null) {
      return;
    }
    dispatch.setError(null);

    if (!force) {
      if (!isRunning && (await rightSize.checkAndInterceptRightSize(content, atts))) {
        return;
      }
    }

    if (force && rightSize.rightSizePending !== null) {
      rightSize.setRightSizePending(null);
      await rightSize.recordRightSizeOutcome({ outcome: 'overridden' });
    }

    setValue('');
    setAttachments([]);
    await sendWith({ content, atts, modelOverrideId: null, force, delivery });
  };

  const lastWords = useLastWords<'send' | 'now' | 'anyway'>({
    text: value,
    targetKey: `${session.id}:${selectedAgentId ?? ''}`,
    onSend: ({ mode }) =>
      void submitDraft({
        force: mode === 'anyway',
        delivery: mode === 'now' && isRunning ? 'now' : 'queue',
      }),
  });

  return {
    sendWith,
    lastWords,
    onSend: () => lastWords.submit({ mode: 'send' }),
    onSendAnyway: () => lastWords.submit({ mode: 'anyway' }),
  };
};
