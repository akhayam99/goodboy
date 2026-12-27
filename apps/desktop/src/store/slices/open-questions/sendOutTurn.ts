import { TurnRefused } from '../turn/refusal/TurnRefused';
import { turnRefusalOf } from '../turn/refusal/turnRefusalOf';
import type { SendTurnInput } from '../turn/types';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly input: SendTurnInput;
};

export type SentTurn =
  | Readonly<{ isOut: true; failure: unknown }>
  | Readonly<{ isOut: false; cause: unknown; wasThrown: boolean }>;

const NOT_STARTED = 'The agent did not start. What you wrote is kept.';

export const sendOutTurn = async ({ get, input }: Params): Promise<SentTurn> => {
  let hasStarted = false;
  try {
    const result = await get().sendTurn({
      ...input,
      onStarted: () => {
        hasStarted = true;
        input.onStarted?.();
      },
    });
    if (hasStarted || result.isLaneQueued === true || result.isAlreadySent === true) {
      return { isOut: true, failure: null };
    }
    const refusal = turnRefusalOf({ result });
    const cause = refusal === null ? new Error(NOT_STARTED) : new TurnRefused({ refusal });
    return { isOut: false, cause, wasThrown: false };
  } catch (cause) {
    return hasStarted ? { isOut: true, failure: cause } : { isOut: false, cause, wasThrown: true };
  }
};
