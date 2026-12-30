import { listTeamAlerts, type Notification } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { isTeamCallFresh } from '../../../features/team/alerts/isTeamCallFresh';
import { teamAlertOf, type TeamAlert } from '../../../features/team/alerts/teamAlertOf';
import type { TeamRow } from '../../../features/team/rows/teamRowTypes';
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

type Call = {
  readonly row: TeamRow;
  readonly alert: TeamAlert;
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

const isOwed = ({ alert: { coalesceKey, action } }: Pick<ToldParams, 'alert'>): boolean =>
  (teamWrites.owed.get(coalesceKey) ?? '') >= action.reasonTs;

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
  const calls = feed.rows
    .filter(({ isNew, place }) => isNew && place === 'forYou')
    .sort((left, right) => Number(left.reasonTs ?? 0) - Number(right.reasonTs ?? 0))
    .flatMap((row): ReadonlyArray<Call> => {
      const channel = byId.get(row.channelId);
      const alert = channel === undefined ? null : teamAlertOf({ row, person, channel });
      if (channel === undefined || alert === null) {
        return [];
      }
      if (isOwed({ alert })) {
        return [{ row, alert }];
      }
      if (!channelIds.includes(row.channelId)) {
        return [];
      }
      if (isTeamCallFresh({ row, channel, marks, channelReads, now })) {
        teamWrites.owed.set(alert.coalesceKey, alert.action.reasonTs);
      }
      return [{ row, alert }];
    });
  if (calls.length === 0) {
    return;
  }
  const told = await listTeamAlerts({ db: tauriDatabase });
  for (const { row, alert } of calls) {
    const { coalesceKey, action } = alert;
    const lines = toldLinesOf({ told, alert });
    const isTold =
      (teamWrites.told.get(coalesceKey) ?? '') >= action.reasonTs ||
      lines.some((line) => line.coalesceKey === coalesceKey);
    const isTwin = lines.some((line) => !line.read);
    if (isTold) {
      teamWrites.owed.delete(coalesceKey);
      continue;
    }
    if (!isTwin && !isOwed({ alert })) {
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
      onStored: () => {
        teamWrites.told.set(coalesceKey, action.reasonTs);
        teamWrites.owed.delete(coalesceKey);
      },
    });
  }
};
