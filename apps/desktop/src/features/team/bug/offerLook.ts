import type { TeamThreadParams } from '../../../store/slices/team/types';
import type { LookHold } from './bugLookTypes';
import { changeLookTurn } from './changeLookTurn';
import { tellLookOver } from './tellLookOver';

type Params = TeamThreadParams & {
  readonly turnId: string;
  readonly hold: LookHold;
  readonly tookMs: number;
};

export const offerLook = ({ hold, tookMs, ...place }: Params): void => {
  changeLookTurn({
    ...place,
    change: { status: 'done', error: null },
    look: { stage: 'offered', runId: null, hold, tookMs },
  });
  void tellLookOver({ ...place, end: 'waiting' });
};
