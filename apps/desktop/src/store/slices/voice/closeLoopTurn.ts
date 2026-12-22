import type { GetFn, SetFn } from './types';
import { writeTurn } from './writeTurn';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly text: string;
};

export const closeLoopTurn = async ({ set, get, text }: Params): Promise<void> => {
  const loop = get().voiceLoop;
  if (loop === null || loop.status !== 'stopped' || loop.planId !== null) {
    return;
  }
  const turn = get().voiceTurns[loop.id];
  if (turn === undefined || turn.status !== 'running') {
    return;
  }
  await writeTurn({
    set,
    get,
    entry: { ...turn, status: 'cancelled', outcome: text, items: loop.items },
  });
};
