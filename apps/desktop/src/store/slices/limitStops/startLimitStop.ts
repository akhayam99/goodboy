import { limitResetWordsOf } from '../../../features/chat/limitResetWordsOf';
import { isTranscriptOwnedTurnError } from '../../../features/chat/turn-errors';
import { CHECK_STATE, NOTHING_CHANGED } from '../notifications/errorRecovery';
import { nowIso } from '../project-mounts/nowIso';
import { sessionById } from '../sessions/sessionIndex';
import { TurnTargetGone } from '../turn/ownFailure/TurnTargetGone';
import { turnRefusalMessage } from '../turn/refusal/turnRefusalMessage';
import { turnRefusalOf } from '../turn/refusal/turnRefusalOf';
import type { SendTurnResult } from '../turn/types';
import { claimLimitStop } from './claimLimitStop';
import { START_WAIT_MAX_MS } from './constants';
import { forgetLimitStop } from './forgetLimitStop';
import { keepLimitStops } from './keepLimitStops';
import { limitStopReads } from './limitStopReads';
import { noticeAutoOfRefusedContinue } from './noticeAutoOfRefusedContinue';
import { returnLimitStop } from './returnLimitStop';
import type { LimitStop } from './state';
import type { LimitStopsDeps } from './types';

type Params = LimitStopsDeps & {
  readonly stop: LimitStop;
};

type SettledParams = Params & {
  readonly result: SendTurnResult;
};

type FailedParams = Params & {
  readonly error: unknown;
  readonly hasStarted: boolean;
};

type PutBackParams = Params & {
  readonly to: 'offered' | 'scheduled';
};

const putBack = ({ set, get, stop, to }: PutBackParams): Promise<void> =>
  returnLimitStop({ set, get, runId: stop.runId, sessionId: stop.sessionId, to, stop });

const settleUnstarted = async ({ set, get, stop, result }: SettledParams): Promise<void> => {
  if (result.isLaneQueued === true || result.isAlreadySent === true) {
    await forgetLimitStop({ set, runId: stop.runId });
    return;
  }
  await putBack({ set, get, stop, to: 'offered' });
  const refusal = turnRefusalOf({ result });
  if (refusal === null) {
    return;
  }
  const message = turnRefusalMessage({ refusal });
  if (stop.autoChild !== undefined) {
    await noticeAutoOfRefusedContinue({ get, stop, message });
    return;
  }
  await get().reportError({
    recovery: NOTHING_CHANGED,
    title: "Couldn't continue after the usage limit",
    error: message,
    sessionId: stop.sessionId,
  });
};

const settleFailed = async ({ set, get, stop, error, hasStarted }: FailedParams): Promise<void> => {
  const isTold = isTranscriptOwnedTurnError({ error });
  const isGone = error instanceof TurnTargetGone;
  if (!hasStarted && (isTold || isGone)) {
    await forgetLimitStop({ set, runId: stop.runId });
  }
  if (!hasStarted && !isTold && !isGone) {
    await putBack({ set, get, stop, to: 'offered' });
  }
  if (isTold) {
    return;
  }
  if (isGone && stop.autoChild !== undefined) {
    await noticeAutoOfRefusedContinue({ get, stop, message: error.advice });
    return;
  }
  await get().reportError({
    recovery: CHECK_STATE,
    title: "Couldn't continue after the usage limit",
    error: isGone ? error.advice : error,
    sessionId: stop.sessionId,
  });
};

const sendStoppedTurn = async ({ set, get, stop }: Params): Promise<void> => {
  if (get().transcripts[stop.agentId] === undefined) {
    await get().loadAgentTranscript(stop.sessionId, stop.agentId);
  }
  if (sessionById(get().sessions, stop.sessionId) === undefined) {
    await putBack({ set, get, stop, to: 'scheduled' });
    return;
  }
  let hasStarted = false;
  let release: () => void = () => undefined;
  const started = new Promise<void>((resolve) => {
    release = resolve;
  });
  const onStarted = (): void => {
    hasStarted = true;
    get().appendTurnEvent(stop.agentId, stop.sessionId, {
      kind: 'decision_note',
      runId: stop.runId,
      message: `Continued after the usage limit reset ${limitResetWordsOf({ resetAtMs: stop.resetAtMs, nowMs: Date.now() })}.`,
      at: nowIso({}),
    });
    void forgetLimitStop({ set, runId: stop.runId });
    release();
  };
  const finished = get()
    .sendTurn({ ...stop.input, ...(stop.input.force === true && { force: false }), onStarted })
    .then(
      (result) => (hasStarted ? undefined : settleUnstarted({ set, get, stop, result })),
      (error: unknown) => settleFailed({ set, get, stop, error, hasStarted }),
    );
  const timer = setTimeout(release, START_WAIT_MAX_MS);
  await Promise.race([started, finished]);
  clearTimeout(timer);
};

export const startLimitStop = async ({ set, get, stop }: Params): Promise<void> => {
  if (sessionById(get().sessions, stop.sessionId) === undefined) {
    return;
  }
  const isClaimed = await claimLimitStop({ runId: stop.runId, from: 'scheduled' });
  if (!isClaimed) {
    return;
  }
  limitStopReads.claim();
  set((state) => ({
    limitStops: keepLimitStops({ stops: state.limitStops, withoutRunId: stop.runId }),
  }));
  try {
    await sendStoppedTurn({ set, get, stop });
  } catch (error) {
    await settleFailed({ set, get, stop, error, hasStarted: false });
  }
};
