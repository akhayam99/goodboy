import { keepToolDrawer } from '../drawer/keepToolDrawer';
import { applyLocation } from './applyLocation';
import { placeWithThread } from './branchThread';
import { canonicalLocation } from './canonicalLocation';
import { currentStack, stackKey } from './currentStack';
import { pushEntry, replaceTop } from './history';
import { navigateToStudio } from './navigateToStudio';
import { EMPTY_FOCUS, type GetFn, type Location, type NavigateParams, type SetFn } from './types';
import { withKnownMount } from './withKnownMount';

export const navigate = (set: SetFn, get: GetFn) => {
  return ({ to, studio, mode, drawer = null }: NavigateParams): void => {
    if (studio !== undefined) {
      navigateToStudio({ set, get, studio, mode: mode ?? 'push' });
      return;
    }
    get().focusStagePlace({ placeId: null });
    const state = get();
    const request = to.at === 'agent' ? to : withKnownMount({ state, place: to });
    const canonical = canonicalLocation({ state, request });
    const resolvedMode = mode ?? 'push';
    const landing = placeWithThread({
      place: canonical.place,
      drawer: canonical.drawer ?? drawer ?? keepToolDrawer({ state, place: canonical.place }),
    });
    const stack = currentStack(state);
    const next: Location = {
      workspaceId: state.currentWorkspaceId,
      place: landing.place,
      studio: null,
      focus: { ...EMPTY_FOCUS, drawer: landing.drawer },
    };
    const updated =
      resolvedMode === 'replace' ? replaceTop({ stack, next }) : pushEntry({ stack, next });
    set((current) => ({ navigation: { ...current.navigation, [stackKey(current)]: updated } }));
    applyLocation({ set, get, location: next, isRestore: false });
  };
};
