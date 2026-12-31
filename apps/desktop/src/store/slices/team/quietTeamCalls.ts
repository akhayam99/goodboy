import { listTeamAlerts, type Notification } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { teamRowKeyOf } from '../../../features/team/view/teamRowKeyOf';
import { tauriDatabase } from '../../../shared/lib/db';
import type { GetFn } from '../../slice-types';
import { isTeamToldWhenNamed } from './isTeamToldWhenNamed';

type Params = {
  readonly get: GetFn;
  readonly workspaceId: WorkspaceId;
  readonly leftChannelIds?: ReadonlyArray<string>;
  readonly goneRowKeys?: ReadonlyArray<string>;
};

type AlertParams = {
  readonly alert: Notification;
};

const NONE: ReadonlyArray<string> = [];

export const quietTeamCalls = async ({
  get,
  workspaceId,
  leftChannelIds = NONE,
  goneRowKeys = NONE,
}: Params): Promise<void> => {
  const isTold = isTeamToldWhenNamed({ get, workspaceId });
  const rows = new Map(
    (get().teamFeeds[workspaceId]?.rows ?? []).map((row) => [teamRowKeyOf(row), row]),
  );
  const isOver = ({ alert: { action } }: AlertParams): boolean => {
    if (action?.kind === 'open-team-look') {
      return false;
    }
    if (!isTold || action?.kind !== 'open-team-thread') {
      return true;
    }
    const key = teamRowKeyOf(action);
    if (leftChannelIds.includes(action.channelId) || goneRowKeys.includes(key)) {
      return true;
    }
    const row = rows.get(key);
    if (row === undefined) {
      return false;
    }
    return row.place !== 'forYou' || row.readUpToTs >= action.reasonTs;
  };
  try {
    const alerts = await listTeamAlerts({ db: tauriDatabase });
    const lit = alerts.filter((alert) => alert.workspaceId === workspaceId && !alert.read);
    for (const alert of lit) {
      if (isOver({ alert })) {
        await get().markNotificationRead(alert.id);
      }
    }
  } catch (error: unknown) {
    console.warn('putting out a Team alert failed', error);
  }
};
