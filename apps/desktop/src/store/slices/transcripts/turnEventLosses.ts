import type { SessionId } from '@goodboy/types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { GetFn } from '../../slice-types';
import type { TurnEventsSaveResult } from './saveTurnEvents';

type ConnectParams = {
  readonly get: GetFn;
};

type SettleParams = {
  readonly result: TurnEventsSaveResult;
  readonly hasSaved: boolean;
};

const untold = new Map<SessionId, unknown>();
let getStore: GetFn | null = null;

export const turnEventLosses = {
  connect: ({ get }: ConnectParams): void => {
    getStore = get;
  },
  settle: ({ result, hasSaved }: SettleParams): void => {
    for (const row of result.lost) {
      untold.set(row.sessionId, result.error);
    }
    if (getStore === null) {
      return;
    }
    for (const [sessionId, error] of untold) {
      void getStore().reportError({
        title: "Couldn't save part of the chat",
        error,
        recovery: CHECK_STATE,
        stays: 'Copy what you need before you close Goodboy.',
        sessionId,
      });
    }
    if (hasSaved) {
      untold.clear();
    }
  },
};
