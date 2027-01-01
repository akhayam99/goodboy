import { stageCellOfStudio } from '../../../shared/navigation/stageCellOfStudio';
import { applyLocation } from './applyLocation';
import { captureLocation } from './captureLocation';
import { currentStack, stackKey } from './currentStack';
import { goHistory } from './goHistory';
import { replaceTop } from './history';
import { EMPTY_FOCUS, type GetFn, type Location, type SetFn, type StudioParams } from './types';

export const amendStudio = (set: SetFn, get: GetFn) => {
  return ({ studio }: StudioParams): void => {
    const state = get();
    if (state.appStudio?.kind !== studio.kind) {
      const placeId = stageCellOfStudio({ state, kind: studio.kind });
      if (placeId !== null) {
        state.setStageStudio({ placeId, studio });
      }
      return;
    }
    const stack = currentStack(state);
    const top = stack.entries[stack.index];
    if (top === undefined) {
      return;
    }
    const updated = replaceTop({ stack, next: { ...top, studio } });
    set((current) => ({
      navigation: { ...current.navigation, [stackKey(current)]: updated },
      appStudio: studio,
    }));
  };
};

export const closeStudio = (set: SetFn, get: GetFn) => {
  return (): void => {
    const state = get();
    const live = captureLocation({ state });
    if (live.studio === null) {
      return;
    }
    if (goHistory({ set, get, delta: -1 })) {
      return;
    }
    const base: Location = { ...live, studio: null, focus: EMPTY_FOCUS };
    const updated = replaceTop({ stack: currentStack(state), next: base });
    set((current) => ({ navigation: { ...current.navigation, [stackKey(current)]: updated } }));
    applyLocation({ set, get, location: base, isRestore: true });
  };
};
