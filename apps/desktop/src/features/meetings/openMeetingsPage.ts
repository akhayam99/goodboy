import { useAppStore } from '../../store';

export const openMeetingsPage = (): void => {
  useAppStore.getState().showMeetingList();
};
