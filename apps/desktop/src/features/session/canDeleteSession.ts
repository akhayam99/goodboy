import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { bindTarget } from '../actions/registry';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const canDeleteSession = ({ state, sessionId }: Params): boolean =>
  bindTarget({ state, target: { kind: 'session', sessionId } })
    ?.resolve()
    .some((action) => action.id === 'session.delete' && action.blockedReason === null) === true;
