import { selectMountForPath } from '../../store/slices/project-mounts/selectors';
import type { AppStore } from '../../store/store';
import type { ObjectTarget } from './types';

type Params = {
  readonly target: ObjectTarget;
  readonly state: AppStore;
};

type MountKeyParams = {
  readonly sessionId: string;
  readonly mountId: string;
};

const mountKeyOf = ({ sessionId, mountId }: MountKeyParams): string =>
  `mount:${sessionId}:${mountId}`;

export const actionRunKeyOf = ({ target, state }: Params): string | null => {
  if (target.kind === 'pullRequest') {
    return `pullRequest:${target.sessionId}:${target.mountId ?? ''}`;
  }
  if (target.kind === 'mount') {
    return mountKeyOf({ sessionId: target.sessionId, mountId: target.mountId });
  }
  if (target.kind === 'diff') {
    const mount = selectMountForPath({
      state,
      sessionId: target.sessionId,
      path: target.worktreePath,
    });
    return mount?.mountId === undefined
      ? `diff:${target.sessionId}:${target.worktreePath}`
      : mountKeyOf({ sessionId: target.sessionId, mountId: mount.mountId });
  }
  if (target.kind === 'session') {
    return `session:${target.sessionId}`;
  }
  if (target.kind === 'agent') {
    return `agent:${target.sessionId}:${target.agentId}`;
  }
  if (target.kind === 'branch') {
    return `branch:${target.facts.name}`;
  }
  if (target.kind === 'artifact' && target.subject.kind === 'stored') {
    return `artifact:${target.sessionId}:${target.subject.artifactId}`;
  }
  return null;
};
