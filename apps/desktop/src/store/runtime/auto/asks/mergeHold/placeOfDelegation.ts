import type { AutoDelegation } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import type { PushPlace } from './withMergeHeld';

type Params = {
  readonly delegation: AutoDelegation;
  readonly sessionId: SessionId;
  readonly mountId: string;
};

type TextParams = {
  readonly value: unknown;
};

const targetTextOf = ({ value }: TextParams): string | null =>
  typeof value === 'string' ? value : null;

export const placeOfDelegation = ({ delegation, sessionId, mountId }: Params): PushPlace => ({
  sessionId,
  mountId,
  worktreePath: targetTextOf({ value: delegation.target['worktreePath'] }),
  branch: targetTextOf({ value: delegation.target['branch'] }),
  projectId: targetTextOf({ value: delegation.target['projectId'] }),
});
