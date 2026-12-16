import type { SessionId } from '@goodboy/types';
import type { ObjectTarget } from '../../../actions/types';

type Params = {
  readonly scopeTarget: ObjectTarget | null;
  readonly parentTarget: ObjectTarget | null;
};

export const askSessionIdOf = ({ scopeTarget, parentTarget }: Params): SessionId | null => {
  if (scopeTarget?.kind === 'session') {
    return scopeTarget.sessionId;
  }
  return parentTarget?.kind === 'session' ? parentTarget.sessionId : null;
};
