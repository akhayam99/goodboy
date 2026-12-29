import type { LimitContinuationState, ProviderRunId } from '@goodboy/types';
import { isTranscriptOwnedTurnError } from '../../../features/chat/turn-errors';
import { TurnRefused } from '../turn/refusal/TurnRefused';
import type { SendTurnInput, SendTurnResult } from '../turn/types';
import { forgetLimitStop } from './forgetLimitStop';
import { keepLimitStops } from './keepLimitStops';
import { limitStopReads } from './limitStopReads';
import { returnLimitStop } from './returnLimitStop';
import type { LimitStop } from './state';
import { takeLimitStop, type TakenLimitStop } from './takeLimitStop';
import type { LimitStopsDeps } from './types';

const ALREADY_STARTING: SendTurnResult = { blockedOverBudget: false, isAlreadySent: true };

type Params = LimitStopsDeps & {
  readonly input: SendTurnInput;
  readonly send: (input: SendTurnInput) => Promise<SendTurnResult>;
};

type HeldParams = Params & {
  readonly runId: ProviderRunId;
  readonly from: Exclude<LimitContinuationState, 'starting'>;
  readonly stop: LimitStop | null;
};

const sendHeld = async ({
  set,
  get,
  input,
  send,
  runId,
  from,
  stop,
}: HeldParams): Promise<SendTurnResult> => {
  let isSettled = false;
  const forget = (): void => {
    if (isSettled) {
      return;
    }
    isSettled = true;
    void forgetLimitStop({ set, runId });
  };
  const giveBack = async (): Promise<void> => {
    if (isSettled) {
      return;
    }
    isSettled = true;
    await returnLimitStop({ set, get, runId, sessionId: input.sessionId, to: from, stop });
  };
  const onStarted = (): void => {
    forget();
    input.onStarted?.();
  };
  try {
    const result = await send({ ...input, onStarted });
    if (result.isLaneQueued === true || result.isAlreadySent === true) {
      forget();
    }
    await giveBack();
    return result;
  } catch (error) {
    if (isTranscriptOwnedTurnError({ error })) {
      forget();
    }
    await giveBack();
    throw error;
  }
};

const takeOrNothing = async ({ runId }: Pick<HeldParams, 'runId'>): Promise<TakenLimitStop> => {
  try {
    return await takeLimitStop({ runId });
  } catch (error) {
    console.warn('taking the continue of an agent before its turn failed', error);
    return { kind: 'nothing' };
  }
};

export const sendHoldingLimitStop = async ({
  set,
  get,
  input,
  send,
}: Params): Promise<SendTurnResult> => {
  const stop = Object.values(get().limitStops).find((entry) => entry.agentId === input.agentId);
  const runId = stop?.runId ?? input.retryOf;
  if (runId === undefined) {
    return send(input);
  }
  const taken = await takeOrNothing({ runId });
  if (taken.kind === 'taken') {
    limitStopReads.claim();
    set((state) => ({
      limitStops: keepLimitStops({ stops: state.limitStops, withoutRunId: runId }),
    }));
    return sendHeld({ set, get, input, send, runId, from: taken.from, stop: stop ?? null });
  }
  if (taken.kind === 'nothing') {
    const onStarted = (): void => {
      void forgetLimitStop({ set, runId });
      input.onStarted?.();
    };
    return send({ ...input, onStarted });
  }
  if (input.retryOf !== runId) {
    return send(input);
  }
  if (taken.kind === 'starting_here') {
    return ALREADY_STARTING;
  }
  throw new TurnRefused({ refusal: 'turn_running' });
};
