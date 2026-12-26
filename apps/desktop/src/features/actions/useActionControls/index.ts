import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useActionRun, useAppStore } from '../../../store';
import { hasActionRunSurface } from '../../../store/slices/action-runs/hasActionRunSurface';
import { selectActionRun } from '../../../store/slices/action-runs/selectActionRun';
import type { Place } from '../../../store/slices/navigation/types';
import { useNow } from '../../../shared/hooks/useNow';
import { actionRunKeyOf } from '../actionRunKeyOf';
import { usePendingMark } from '../hooks/usePendingMark';
import { pendingSecondsOf } from '../pendingSecondsOf';
import { useActionEnv } from '../useActionEnv';
import { useObjectActions } from '../useObjectActions';
import type { ActionSettled } from '../ActionSettled';
import type { ActionSlot, ObjectTarget, ResolvedAction } from '../types';

type Params = {
  readonly target: ObjectTarget | null;
  readonly anchorKey?: string | null;
  readonly scopeKey?: string | null;
};

type ActionFailure = {
  readonly actionId: string;
  readonly message: string;
  readonly error: unknown;
  readonly choice: string | null;
};

type ActionOutcome = {
  readonly actionId: string;
  readonly message: string;
  readonly place?: Place;
};

type ConfirmParams = {
  readonly choice?: string | null;
  readonly insteadId?: string;
};

type TriggerParams = {
  readonly actionId: string;
  readonly isSaidOnPage?: boolean;
};

type ExecuteParams = {
  readonly actionId: string;
  readonly choice?: string | null;
};

export type ActionControls = {
  readonly target: ObjectTarget | null;
  readonly actions: ReadonlyArray<ResolvedAction>;
  readonly inSlot: (params: { readonly slot: ActionSlot }) => ReadonlyArray<ResolvedAction>;
  readonly pendingId: string | null;
  readonly heldId: string | null;
  readonly pendingSeconds: number | null;
  readonly confirming: ResolvedAction | null;
  readonly failure: ActionFailure | null;
  readonly outcome: ActionOutcome | null;
  readonly trigger: (params: TriggerParams) => void;
  readonly confirm: (params?: ConfirmParams) => Promise<void>;
  readonly cancel: () => void;
  readonly retry: () => void;
  readonly retrySettled: () => Promise<ActionSettled>;
  readonly dismissFailure: () => void;
  readonly dismissOutcome: () => void;
};

type DoneToOfParams = {
  readonly actions: ReadonlyArray<ResolvedAction>;
  readonly actionId: string;
};

const doneToOf = ({ actions, actionId }: DoneToOfParams): { readonly place?: Place } => {
  const place = actions.find((candidate) => candidate.id === actionId)?.doneTo;
  return place === undefined ? {} : { place };
};

export const useActionControls = ({
  target,
  anchorKey = null,
  scopeKey = null,
}: Params): ActionControls => {
  const instanceId = useId();
  const sharedKey = useAppStore((state) =>
    target === null ? null : actionRunKeyOf({ target, state }),
  );
  const runKey = target === null ? null : (sharedKey ?? `instance:${instanceId}:${scopeKey ?? ''}`);
  const sessionId = target !== null && 'sessionId' in target ? target.sessionId : null;
  const hasRunSurface = useCallback(
    () => hasActionRunSurface({ state: useAppStore.getState(), key: runKey }),
    [runKey],
  );
  const env = useActionEnv({
    origin: 'button',
    anchorKey,
    isOutcomeShown: true,
    hasRunSurface,
    isRunClaimed: true,
  });
  const { actions, runWithOutcome } = useObjectActions({ target, env });
  const run = useActionRun({ key: runKey });
  const pending = run !== null && run.phase === 'pending' ? run : null;
  const isMarked = usePendingMark({
    startedAt: pending?.startedAt ?? null,
    token: pending?.token ?? null,
  });
  const shown = isMarked ? pending : null;
  const now = useNow(1_000, pending !== null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  useEffect(() => {
    setConfirmingId(null);
  }, [scopeKey]);

  useEffect(() => {
    if (runKey === null) {
      return undefined;
    }
    useAppStore.getState().attachActionRunSurface({ key: runKey });
    return () => {
      const store = useAppStore.getState();
      store.detachActionRunSurface({ key: runKey });
      if (sharedKey === null) {
        store.dropActionRun({ key: runKey });
      }
    };
  }, [runKey, sharedKey]);

  const isPendingNow = useCallback(
    () => selectActionRun({ state: useAppStore.getState(), key: runKey })?.phase === 'pending',
    [runKey],
  );

  const execute = useCallback(
    async ({ actionId, choice = null }: ExecuteParams): Promise<ActionSettled> => {
      if (runKey === null) {
        return { kind: 'skipped' };
      }
      const action = actions.find((candidate) => candidate.id === actionId);
      const doneLabel = action?.doneLabel ?? null;
      let settled: ActionSettled = { kind: 'ok' };
      const status = await useAppStore.getState().runAction({
        key: runKey,
        sessionId,
        actionId,
        choice,
        word: action?.pendingLabel ?? null,
        task: async () => {
          try {
            const result = await runWithOutcome({ actionId, choice });
            return doneLabel !== null && result === 'done' ? doneLabel : null;
          } catch (error) {
            settled = { kind: 'failed', error };
            throw error;
          }
        },
      });
      return status === 'busy' ? { kind: 'skipped' } : settled;
    },
    [actions, runKey, runWithOutcome, sessionId],
  );

  const dismiss = useCallback(() => {
    if (runKey !== null) {
      useAppStore.getState().dismissActionRun({ key: runKey });
    }
  }, [runKey]);

  const trigger = useCallback(
    ({ actionId, isSaidOnPage = false }: TriggerParams) => {
      const action = actions.find((candidate) => candidate.id === actionId);
      if (action === undefined || action.blockedReason !== null || isPendingNow()) {
        return;
      }
      if (action.confirm !== null && !isSaidOnPage) {
        dismiss();
        setConfirmingId(actionId);
        return;
      }
      void execute({ actionId });
    },
    [actions, dismiss, execute, isPendingNow],
  );

  const confirming = useMemo(
    () =>
      confirmingId === null
        ? null
        : (actions.find(
            (candidate) => candidate.id === confirmingId && candidate.confirm !== null,
          ) ?? null),
    [actions, confirmingId],
  );

  const confirm = useCallback(
    async (params?: ConfirmParams) => {
      if (confirming === null) {
        return;
      }
      const insteadId = params?.insteadId;
      const instead =
        insteadId === undefined
          ? null
          : actions.find(
              (candidate) => candidate.id === insteadId && candidate.blockedReason === null,
            );
      if (instead === undefined) {
        return;
      }
      if (isPendingNow()) {
        return;
      }
      const actionId = instead === null ? confirming.id : instead.id;
      setConfirmingId(null);
      await execute({ actionId, choice: params?.choice ?? null });
    },
    [actions, confirming, execute, isPendingNow],
  );

  const cancel = useCallback(() => setConfirmingId(null), []);

  const failure = useMemo<ActionFailure | null>(
    () =>
      run === null || run.phase !== 'failed'
        ? null
        : {
            actionId: run.actionId,
            message: run.message ?? '',
            error: run.error,
            choice: run.choice,
          },
    [run],
  );

  const outcome = useMemo<ActionOutcome | null>(
    () =>
      run === null || run.phase !== 'done' || run.message === null
        ? null
        : {
            actionId: run.actionId,
            message: run.message,
            ...doneToOf({ actions, actionId: run.actionId }),
          },
    [actions, run],
  );

  const retry = useCallback(() => {
    if (failure !== null) {
      void execute({ actionId: failure.actionId, choice: failure.choice });
    }
  }, [execute, failure]);

  const retrySettled = useCallback(async (): Promise<ActionSettled> => {
    if (failure === null) {
      return { kind: 'skipped' };
    }
    return execute({ actionId: failure.actionId, choice: failure.choice });
  }, [execute, failure]);

  const inSlot = useCallback(
    ({ slot }: { readonly slot: ActionSlot }) => actions.filter((action) => action.slot === slot),
    [actions],
  );

  return {
    target,
    actions,
    inSlot,
    pendingId: shown?.actionId ?? null,
    heldId: pending?.actionId ?? null,
    pendingSeconds: pendingSecondsOf({ startedAt: shown?.startedAt ?? null, now }),
    confirming,
    failure,
    outcome,
    trigger,
    confirm,
    cancel,
    retry,
    retrySettled,
    dismissFailure: dismiss,
    dismissOutcome: dismiss,
  };
};
