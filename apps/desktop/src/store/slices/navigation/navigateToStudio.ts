import { selectIsGridShown } from '../../../shared/navigation/selectIsGridShown';
import { stagePlaceOfStudio } from '../shellStage/stagePlaceOfStudio';
import { captureLocation } from './captureLocation';
import { currentStack, stackKey } from './currentStack';
import { pushEntry, replaceTop } from './history';
import { EMPTY_FOCUS, type GetFn, type NavigateMode, type SetFn, type StudioPlace } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly studio: StudioPlace;
  readonly mode: NavigateMode;
};

export const navigateToStudio = ({ set, get, studio, mode }: Params): void => {
  const state = get();
  const stack = currentStack(state);
  const live = captureLocation({ state });
  const next = { ...live, studio, focus: EMPTY_FOCUS };
  const isOverGrid =
    selectIsGridShown({ state }) &&
    stagePlaceOfStudio({ kind: live.studio?.kind ?? null }) !== null &&
    stagePlaceOfStudio({ kind: studio.kind }) === null;
  const updated =
    mode === 'replace' && live.studio !== null && !isOverGrid
      ? replaceTop({ stack, next })
      : pushEntry({ stack, next });
  set((current) => ({
    navigation: { ...current.navigation, [stackKey(current)]: updated },
    appStudio: studio,
  }));
};
