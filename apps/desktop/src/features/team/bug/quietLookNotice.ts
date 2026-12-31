import { useAppStore } from '../../../store';
import type { TeamThreadParams } from '../../../store/slices/team/types';
import { lookNoticeKeyOf } from './lookNoticeKeyOf';

type Params = TeamThreadParams;

export const quietLookNotice = async ({ ...thread }: Params): Promise<void> => {
  const { notifications, markNotificationRead } = useAppStore.getState();
  const key = lookNoticeKeyOf(thread);
  const lit = notifications.find((line) => line.coalesceKey === key && !line.read);
  if (lit !== undefined) {
    await markNotificationRead(lit.id);
  }
};
