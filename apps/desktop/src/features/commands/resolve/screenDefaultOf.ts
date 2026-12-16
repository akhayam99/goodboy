import type { AppStore } from '../../../store/store';
import type { ScreenContext } from '../plan';
import type { ResolvedValue } from '../resolvedArgs';
import type { ObjectArgKind } from './objectArgKinds';
import { screenValueOf } from './screenValueOf';

type Params = {
  readonly kind: ObjectArgKind | null;
  readonly state: AppStore;
  readonly screen: ScreenContext;
};

export const screenDefaultOf = ({ kind, state, screen }: Params): ResolvedValue | null => {
  if (kind === null || kind === 'session') {
    return screen.sessionId;
  }
  return screenValueOf({ kind, state, screen });
};
