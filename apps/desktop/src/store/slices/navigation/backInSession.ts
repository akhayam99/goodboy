import type { SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import { backOf } from './backOf';
import { currentStack, stackKey } from './currentStack';
import { goHistory } from './goHistory';
import { insertBelow } from './history';
import { keepLeadRow } from './keepLeadRow';
import { sessionLocationOf } from './sessionLocationOf';
import { EMPTY_FOCUS, type Location } from './types';

type Params = {
  readonly sessionId: SessionId;
};

export const backInSession = ({ set, get }: SliceDeps) => {
  return ({ sessionId }: Params): void => {
    const state = get();
    const target = backOf({ state, sessionId });
    if (target === null || target.word === null) {
      return;
    }
    const { place: from } = sessionLocationOf({ state, sessionId });
    const stack = currentStack(state);
    if (target.isVisited) {
      goHistory({ set, get, delta: target.index - stack.index });
      keepLeadRow({ get, from });
      return;
    }
    const next: Location = {
      workspaceId: state.currentWorkspaceId,
      place: target.place,
      studio: null,
      focus: EMPTY_FOCUS,
    };
    const inserted = insertBelow({ stack, next, at: target.index });
    set((current) => ({
      navigation: { ...current.navigation, [stackKey(current)]: inserted.stack },
    }));
    goHistory({ set, get, delta: inserted.at - inserted.stack.index });
    keepLeadRow({ get, from });
  };
};
