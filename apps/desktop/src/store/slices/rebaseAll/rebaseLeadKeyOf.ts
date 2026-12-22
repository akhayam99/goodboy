import type { MountId, SessionId } from '@goodboy/types';

type Params = {
  readonly sessionId: SessionId;
  readonly mountIds: ReadonlyArray<MountId>;
};

export const rebaseLeadKeyOf = ({ sessionId, mountIds }: Params): string =>
  `rebase:${sessionId}:${[...mountIds].sort().join(',')}`;
