import {
  claimLimitContinuation,
  deleteLimitContinuation,
  handBackLimitContinuation,
} from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { readLaunchId } from '../../../shared/lib/readLaunchId';
import { limitResetWordsOf } from '../../../features/chat/limitResetWordsOf';
import { isTranscriptOwnedTurnError } from '../../../features/chat/turn-errors';
import { CHECK_STATE, NOTHING_CHANGED } from '../notifications/errorRecovery';
import { nowIso } from '../project-mounts/nowIso';
import { sessionById } from '../sessions/sessionIndex';
import { turnRefusalMessage } from '../turn/refusal/turnRefusalMessage';
import { turnRefusalOf } from '../turn/refusal/turnRefusalOf';
import type { SendTurnResult } from '../turn/types';
import { automaticStarts } from './automaticStarts';
import { START_WAIT_MAX_MS } from './constants';
import { keepLimitStops } from './keepLimitStops';
import { limitStopReads } from './limitStopReads';
import { noticeAutoOfRefusedContinue } from './noticeAutoOfRefusedContinue';
import { offerLimitStopAgain } from './offerLimitStopAgain';
import type { LimitStop } from './state';
import type { LimitStopsDeps } from './types';

type Params = LimitStopsDeps & {
  readonly stop: LimitStop;
};

type StartParams = Params & {
  readonly automaticCount: number;
};

type SettledParams = Params & {
  readonly result: SendTurnResult;
};

type FailedParams = Params & {
  readonly error: unknown;
  readonly hasStarted: boolean;
};

const forget = async ({ stop }: Pick<Params, 'stop'>): Promise<void> => {
  try {
    await deleteLimitContinuation({ db: tauriDatabase, id: stop.runId });
  } catch (error) {
    console.warn('forgetting a continue that started failed', error);
  }
};

const settleUnstarted = async ({ set, get, stop, result }: SettledParams): Promise<void> => {
  if (result.isLaneQueued === true || result.isAlreadySent === true) {
    await forget({ stop });
    return;
  }
  await offerLimitStopAgain({ set, get, stop });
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
  if (!hasStarted) {
    await offerLimitStopAgain({ set, get, stop });
  }
  if (isTranscriptOwnedTurnError({ error })) {
    return;
  }
  await get().reportError({
    recovery: CHECK_STATE,
    title: "Couldn't continue after the usage limit",
    error,
    sessionId: stop.sessionId,
  });
};

const sendStoppedTurn = async ({ set, get, stop, automaticCount }: StartParams): Promise<void> => {
  if (get().transcripts[stop.agentId] === undefined) {
    await get().loadAgentTranscript(stop.sessionId, stop.agentId);
  }
  if (sessionById(get().sessions, stop.sessionId) === undefined) {
    await handBackLimitContinuation({ db: tauriDatabase, id: stop.runId });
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
    void forget({ stop });
    release();
  };
  automaticStarts.open({ agentId: stop.agentId, count: automaticCount });
  const finished = get()
    .sendTurn({ ...stop.input, ...(stop.input.force === true && { force: false }), onStarted })
    .then(
      (result) => (hasStarted ? undefined : settleUnstarted({ set, get, stop, result })),
      (error: unknown) => settleFailed({ set, get, stop, error, hasStarted }),
    )
    .finally(() => automaticStarts.close({ agentId: stop.agentId }));
  const timer = setTimeout(release, START_WAIT_MAX_MS);
  await Promise.race([started, finished]);
  clearTimeout(timer);
};

export const startLimitStop = async ({
  set,
  get,
  stop,
  automaticCount,
}: StartParams): Promise<void> => {
  const isClaimed = await claimLimitContinuation({
    db: tauriDatabase,
    id: stop.runId,
    launchId: await readLaunchId(),
    nowMs: Date.now(),
  });
  if (!isClaimed) {
    return;
  }
  limitStopReads.claim();
  set((state) => ({
    limitStops: keepLimitStops({ stops: state.limitStops, withoutRunId: stop.runId }),
  }));
  try {
    await sendStoppedTurn({ set, get, stop, automaticCount });
  } catch (error) {
    await settleFailed({ set, get, stop, error, hasStarted: false });
  }
};
