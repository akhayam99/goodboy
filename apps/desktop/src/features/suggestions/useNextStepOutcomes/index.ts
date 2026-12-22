import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { IsoDateTime, SessionId } from '@goodboy/types';
import { deleteNudgeEvent, insertNudgeEvent, type NudgeOutcome } from '@goodboy/db';
import { useAppStore } from '../../../store';
import { tauriDatabase } from '../../../shared/lib/db';
import type { NextStepOutcome } from '../nextStepGates';
import { nextStepNudgeKind } from '../nextStepOutcomes';
import type { SuggestionKind } from '../types';
import { OUTCOME_REVISIONS } from './outcomeRevisions';

type Params = {
  readonly sessionId: SessionId;
};

export type NextStepGateState = {
  readonly outcomes: ReadonlyArray<NextStepOutcome>;
  readonly dismissedFingerprints: ReadonlySet<string>;
  readonly loadedFor: SessionId | null;
};

const EMPTY_OUTCOMES: ReadonlyArray<NextStepOutcome> = [];

const EMPTY_GATE_STATE: NextStepGateState = {
  outcomes: EMPTY_OUTCOMES,
  dismissedFingerprints: new Set<string>(),
  loadedFor: null,
};

export const useNextStepOutcomes = ({ sessionId }: Params): NextStepGateState => {
  const outcomes = useAppStore((state) => state.sessionNextStepOutcomes[sessionId]);
  const dismissedFingerprints = useAppStore((state) => state.sessionDismissedNextSteps[sessionId]);
  const loadSessionNextStepOutcomes = useAppStore((state) => state.loadSessionNextStepOutcomes);
  const watch = useCallback(
    (listener: () => void) => OUTCOME_REVISIONS.subscribe({ sessionId, listener }),
    [sessionId],
  );
  const revision = useSyncExternalStore(watch, () => OUTCOME_REVISIONS.read({ sessionId }));
  const seen = useRef<{ readonly sessionId: SessionId; readonly revision: number } | null>(null);

  useEffect(() => {
    const previous = seen.current;
    seen.current = { sessionId, revision };
    const isRevisionBump =
      previous !== null && previous.sessionId === sessionId && previous.revision !== revision;
    if (
      !isRevisionBump &&
      useAppStore.getState().sessionNextStepOutcomes[sessionId] !== undefined
    ) {
      return;
    }
    loadSessionNextStepOutcomes({ sessionId }).catch((error: unknown) => {
      console.error(`[next steps] outcomes load failed for session ${sessionId}`, error);
    });
  }, [loadSessionNextStepOutcomes, revision, sessionId]);

  return useMemo(
    () =>
      outcomes === undefined && dismissedFingerprints === undefined
        ? EMPTY_GATE_STATE
        : {
            outcomes: outcomes ?? EMPTY_OUTCOMES,
            dismissedFingerprints: dismissedFingerprints ?? EMPTY_GATE_STATE.dismissedFingerprints,
            loadedFor: outcomes === undefined ? null : sessionId,
          },
    [dismissedFingerprints, outcomes, sessionId],
  );
};

type RecordParams = {
  readonly sessionId: SessionId;
  readonly kind: SuggestionKind;
  readonly outcome: NudgeOutcome;
  readonly fingerprint?: string;
};

export const recordNextStepOutcome = async ({
  sessionId,
  kind,
  outcome,
  fingerprint,
}: RecordParams): Promise<string | null> => {
  const now = new Date().toISOString() as IsoDateTime;
  const id = crypto.randomUUID();
  try {
    await insertNudgeEvent(tauriDatabase, {
      id,
      sessionId,
      ts: now,
      kind: nextStepNudgeKind({ kind }),
      contextJson: fingerprint == null ? null : JSON.stringify({ fingerprint }),
      outcome,
      outcomeTs: now,
    });
    OUTCOME_REVISIONS.bump({ sessionId });
    return id;
  } catch {
    return null;
  }
};

type RevertParams = {
  readonly sessionId: SessionId;
  readonly id: string;
};

export const revertNextStepOutcome = async ({ sessionId, id }: RevertParams): Promise<void> => {
  await deleteNudgeEvent({ db: tauriDatabase, sessionId, id });
  OUTCOME_REVISIONS.bump({ sessionId });
};
