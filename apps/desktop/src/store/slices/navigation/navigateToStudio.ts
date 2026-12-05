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
  const updated =
    mode === 'replace' && live.studio !== null
      ? replaceTop({ stack, next })
      : pushEntry({ stack, next });
  set((current) => ({
    navigation: { ...current.navigation, [stackKey(current)]: updated },
    appStudio: studio,
  }));
};
