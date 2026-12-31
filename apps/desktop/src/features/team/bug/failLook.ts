import { formatError } from '@goodboy/ui';
import type { TeamThreadParams } from '../../../store/slices/team/types';
import { changeLookTurn } from './changeLookTurn';
import { lookTurnOf } from './lookTurnOf';
import { tellLookOver } from './tellLookOver';

type Params = TeamThreadParams & {
  readonly turnId: string;
  readonly error: unknown;
};

export const failLook = ({ error, ...place }: Params): void => {
  if (lookTurnOf(place)?.status !== 'running') {
    return;
  }
  changeLookTurn({
    ...place,
    change: { status: 'failed', runId: null, error: formatError(error) },
  });
  void tellLookOver({ ...place, end: 'failed' });
};
