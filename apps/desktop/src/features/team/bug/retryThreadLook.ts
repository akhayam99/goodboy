import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import type { TeamThreadParams } from '../../../store/slices/team/types';
import { changeLookTurn } from './changeLookTurn';
import { failLook } from './failLook';
import { isThreadBusy } from './isThreadBusy';
import { lookTurnOf } from './lookTurnOf';
import { readBugInCode } from './readBugInCode';
import { STARTING } from './STARTING';
import { startLookWhenHeld } from './startLookWhenHeld';

type Params = TeamThreadParams & { readonly turnId: string };

export const retryThreadLook = async ({ ...place }: Params): Promise<void> => {
  const turns = useAppStore.getState().teamChats[teamThreadKeyOf(place)] ?? [];
  const look = lookTurnOf(place)?.look ?? null;
  if (look === null || isThreadBusy({ turns })) {
    return;
  }
  if (look.hold !== 'held') {
    await readBugInCode(place);
    return;
  }
  changeLookTurn({
    ...place,
    change: { status: 'running', runId: null, reading: STARTING, answer: null, error: null },
    look: { stage: 'telling', runId: null, startedAt: Date.now(), finding: null },
  });
  try {
    await startLookWhenHeld(place);
  } catch (error) {
    failLook({ ...place, error });
  }
};
