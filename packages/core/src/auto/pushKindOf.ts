import type { RemoteRead } from './remoteWatch';

export type PushKind = 'first' | 'plain' | 'lease';

type PushKindParams = {
  readonly remote: RemoteRead | null;
  readonly sha: string;
  readonly isAncestor: boolean | null;
};

export const pushKindOf = ({ remote, sha, isAncestor }: PushKindParams): PushKind => {
  if (remote === null || remote.kind === 'unknown') {
    return 'plain';
  }
  if (remote.kind === 'absent') {
    return 'first';
  }
  if (remote.sha === sha || isAncestor === true) {
    return 'plain';
  }
  return 'lease';
};
