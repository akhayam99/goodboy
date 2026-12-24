import { locationKey } from './locationKey';
import type { Place, SessionTarget } from './types';

type Params = {
  readonly place: Place;
};

type MountTarget = Extract<SessionTarget, { readonly kind: 'diff' | 'branch' }>;

type TargetParams = {
  readonly target: MountTarget;
};

const mountPageOf = ({ target }: TargetParams): string => {
  const mount = target.kind === 'branch' ? (target.mountId ?? target.mountPath) : target.mountPath;
  const commit = target.focus?.kind === 'commit' ? `:${target.focus.sha}` : '';
  const path = target.focus?.path == null ? '' : `#${target.focus.path}`;
  return `${target.kind}:${mount ?? ''}${commit}${path}`;
};

export const pageKeyOf = ({ place }: Params): string => {
  if (place.at !== 'session') {
    return locationKey({ place });
  }
  const { view } = place;
  const { target } = view;
  if (target?.kind === 'artifact') {
    return `artifact:${target.artifactId}`;
  }
  if (view.agentId !== null) {
    return `agent:${view.agentId}`;
  }
  if (target?.kind === 'branch' || target?.kind === 'diff') {
    return mountPageOf({ target });
  }
  return locationKey({ place });
};
