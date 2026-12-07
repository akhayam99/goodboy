import type { AppState } from '../../types';
import { captureLocation } from '../navigation/captureLocation';
import type { Location } from '../navigation/types';

type StateParams = {
  readonly state: AppState;
};

type NavMark = {
  readonly place: string;
  readonly studio: Location['studio'];
  readonly drawer: AppState['drawer'];
};

const marked: { value: NavMark | null } = { value: null };

const navOf = ({ state }: StateParams): NavMark => {
  const location = captureLocation({ state });
  return { place: JSON.stringify(location.place), studio: location.studio, drawer: state.drawer };
};

export const boardPaintNav = {
  clear: (): void => {
    marked.value = null;
  },
  mark: ({ state }: StateParams): void => {
    marked.value = navOf({ state });
  },
  hasMovedSince: ({ state }: StateParams): boolean => {
    const before = marked.value;
    if (before === null) {
      return false;
    }
    const after = navOf({ state });
    return (
      before.place !== after.place ||
      before.studio !== after.studio ||
      before.drawer !== after.drawer
    );
  },
};
