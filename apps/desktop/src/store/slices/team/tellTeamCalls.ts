import { listTeamAlerts, type Notification } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { isTeamCallFresh } from '../../../features/team/alerts/isTeamCallFresh';
import { teamAlertOf, type TeamAlert } from '../../../features/team/alerts/teamAlertOf';
import { tauriDatabase } from '../../../shared/lib/db';
import type { GetFn } from '../../slice-types';
import { isTeamToldWhenNamed } from './isTeamToldWhenNamed';
import type { TeamFeed } from './state';
import { teamNameOf } from './teamNameOf';
import { teamWrites } from './teamWrites';

type Params = {
  readonly get: GetFn;
  readonly workspaceId: WorkspaceId;
  readonly feed: TeamFeed;
  readonly channelIds: ReadonlyArray<string>;
  readonly now: number;
};

type ToldParams = {
  readonly told: ReadonlyArray<Notification>;
  readonly alert: TeamAlert;
};

const toldLinesOf = ({ told, alert: { action } }: ToldParams): ReadonlyArray<Notification> =>
  told.filter(
    (line) =>
      line.action?.kind === 'open-team-thread' &&
      line.action.channelId === action.channelId &&
      line.action.threadTs === action.threadTs &&
      line.action.reasonTs >= action.reasonTs,
  );

export const tellTeamCalls = async ({
  get,
  workspaceId,
  feed,
  channelIds,
  now,
}: Params): Promise<void> => {
  if (!isTeamToldWhenNamed({ get, workspaceId })) {
    return;
  }
  const { person, marks, channelReads } = feed;
  const byId = new Map(feed.channels.map((channel) => [channel.channelId, channel]));
  const rows = feed.rows
    .filter(
      ({ channelId, isNew, place }) =>
        isNew && place === 'forYou' && channelIds.includes(channelId),
    )
    .sort((left, right) => Number(left.reasonTs ?? 0) - Number(right.reasonTs ?? 0));
  if (rows.length === 0) {
    return;
  }
  const told = await listTeamAlerts({ db: tauriDatabase });
  for (const row of rows) {
    const channel = byId.get(row.channelId);
    const alert = channel === undefined ? null : teamAlertOf({ row, person, channel });
    if (channel === undefined || alert === null) {
      continue;
    }
    const { coalesceKey, action } = alert;
    const lines = toldLinesOf({ told, alert });
    const isTold =
      (teamWrites.told.get(coalesceKey) ?? '') >= action.reasonTs ||
      lines.some((line) => line.coalesceKey === coalesceKey);
    const isTwin = lines.some((line) => !line.read);
    if (isTold || !(isTwin || isTeamCallFresh({ row, channel, marks, channelReads, now }))) {
      continue;
    }
    const { did, body } = alert;
    const from = await teamNameOf({ get, workspaceId, row });
    await get().emitNotification({
      kind: 'team',
      severity: 'info',
      isUnread: true,
      workspaceId,
      title: `${from} ${did}`,
      body,
      coalesceKey,
      action,
    });
    teamWrites.told.set(coalesceKey, action.reasonTs);
  }
};
