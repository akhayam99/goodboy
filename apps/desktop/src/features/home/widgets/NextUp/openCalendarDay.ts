import { useAppStore } from '../../../../store';
import { openDestination } from '../../../../shared/navigation/openDestination';

type Params = {
  readonly day: number;
};

export const openCalendarDay = ({ day }: Params): void => {
  useAppStore.getState().showCalendarDay({ day });
  openDestination({ id: 'calendar' });
};
