import { useAppStore } from '../../../store';
import type { TeamThreadParams } from '../../../store/slices/team/types';
import { teamPlaceNameOf } from '../view/teamPlaceNameOf';
import { lookNoticeKeyOf } from './lookNoticeKeyOf';

type LookEnd = 'ready' | 'waiting' | 'failed';

type Params = TeamThreadParams & { readonly end: LookEnd };

const TITLES = {
  ready: 'An analysis is ready',
  waiting: 'An analysis waits for you',
  failed: 'Looking into a thread failed',
} as const satisfies Record<LookEnd, string>;

export const tellLookOver = async ({ end, ...thread }: Params): Promise<void> => {
  const { workspaceId, channelId, threadTs } = thread;
  const { teamOnScreen, teamFeeds, emitNotification } = useAppStore.getState();
  const shown = teamOnScreen[workspaceId] ?? null;
  const isOnScreen = shown?.channelId === channelId && shown.threadTs === threadTs;
  if (isOnScreen && document.hasFocus()) {
    return;
  }
  const channel = teamFeeds[workspaceId]?.channels.find((one) => one.channelId === channelId);
  await emitNotification({
    kind: 'team',
    severity: 'info',
    isUnread: true,
    workspaceId,
    title: TITLES[end],
    body: channel === undefined ? null : teamPlaceNameOf({ channel }),
    coalesceKey: lookNoticeKeyOf({ workspaceId, channelId, threadTs }),
    action: { kind: 'open-team-look', workspaceId, channelId, threadTs },
  });
};
