import { openDestination } from '../../../shared/navigation/openDestination';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
};

export const showCalendarFirst = ({ state }: Params): void => {
  if (state.appStudio?.kind === 'calendar') {
    return;
  }
  openDestination({ id: 'calendar' });
};
