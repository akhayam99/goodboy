import type { TeamThreadParams } from '../../../store/slices/team/types';
import { confinedRoutingOf } from '../../workspace-chat/confinedRoutingOf';
import { lookTurnOf } from './lookTurnOf';
import { offerLook } from './offerLook';
import { readBugInCode } from './readBugInCode';

type Params = TeamThreadParams & { readonly turnId: string };

export const startLookWhenHeld = async ({ ...place }: Params): Promise<void> => {
  const routing = await confinedRoutingOf({ workspaceId: place.workspaceId });
  const turn = lookTurnOf(place);
  const look = turn?.look ?? null;
  if (turn?.status !== 'running' || look === null || look.stage !== 'telling') {
    return;
  }
  if (routing !== null) {
    await readBugInCode({ ...place, routing });
    return;
  }
  offerLook({
    ...place,
    hold: 'none-held',
    tookMs: look.tookMs + Date.now() - look.startedAt,
  });
};
