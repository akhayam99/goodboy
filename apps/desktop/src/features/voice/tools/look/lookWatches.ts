import type { WorkspaceId } from '@goodboy/types';
import { endsTextOf } from '../../watch/endsTextOf';
import { thenTextOf } from '../../watch/thenTextOf';
import { waitsForTextOf } from '../../watch/waitsForTextOf';
import type { LookParams } from './lookParams';

type Params = Pick<LookParams, 'state' | 'now'> & {
  readonly workspaceId: WorkspaceId | null;
};

export const lookWatches = ({ state, now, workspaceId }: Params) => {
  const open = Object.values(state.voiceWatches)
    .filter((watch) => watch.state === 'waiting' && watch.workspaceId === workspaceId)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return {
    count: open.length,
    watches: open.map((watch) => ({
      waitingFor: waitsForTextOf({ condition: watch.condition }),
      then: thenTextOf({ thenStep: watch.thenStep }),
      ends: endsTextOf({ expiresAt: watch.expiresAt, now }),
    })),
  };
};
