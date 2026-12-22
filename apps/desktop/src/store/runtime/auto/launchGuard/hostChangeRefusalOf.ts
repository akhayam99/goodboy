import {
  changeGateOf,
  changeRefusalOf,
  isChangeGateOn,
  pathsOfPatch,
  type ChangeRules,
} from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type { AutoPorts, HostChanges } from '../ports';

export type HostChangeRefusal = Readonly<{
  message: string;
  isRetryable: boolean;
}>;

type Params = {
  readonly ports: AutoPorts;
  readonly sessionId: SessionId;
  readonly worktreePath: string;
  readonly branch: string;
  readonly sha: string;
  readonly changes: ChangeRules;
  readonly isRewrite: boolean;
};

type OwnParams = {
  readonly ports: AutoPorts;
  readonly sessionId: SessionId;
  readonly worktreePath: string;
  readonly sha: string;
};

const ownChangesOf = async ({
  ports,
  sessionId,
  worktreePath,
  sha,
}: OwnParams): Promise<HostChanges> => {
  const patch = await ports.readOwnPatch({ sessionId, worktreePath, head: sha });
  return { paths: pathsOfPatch({ patch }), patch };
};

export const hostChangeRefusalOf = async ({
  ports,
  sessionId,
  worktreePath,
  branch,
  sha,
  changes,
  isRewrite,
}: Params): Promise<HostChangeRefusal | null> => {
  if (!isChangeGateOn({ rules: changes })) {
    return null;
  }
  try {
    const host = isRewrite
      ? await ownChangesOf({ ports, sessionId, worktreePath, sha })
      : await ports.readHostChanges({ sessionId, worktreePath, branch, head: sha });
    const verdict = changeGateOf({ rules: changes, paths: host.paths, patch: host.patch });
    if (verdict.kind === 'clear') {
      return null;
    }
    return { message: changeRefusalOf({ verdict, stage: 'publish' }), isRetryable: false };
  } catch (error) {
    return {
      message: `${changeRefusalOf({ verdict: { kind: 'unread' }, stage: 'publish' })} (${formatError(error)})`,
      isRetryable: true,
    };
  }
};
