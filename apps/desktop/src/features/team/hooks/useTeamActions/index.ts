import { useMemo } from 'react';
import { tomorrowAtNine } from '../../../../shared/later/tomorrowAtNine';
import { useAppStore } from '../../../../store';
import { followTeamChannel } from '../../followTeamChannel';
import type { TeamRow } from '../../rows/teamRowTypes';

type RowParams = {
  readonly row: TeamRow;
};

export type TeamActions = {
  readonly done: (params: RowParams) => Promise<boolean>;
  readonly later: (params: RowParams) => Promise<boolean>;
  readonly follow: (params: RowParams) => Promise<void>;
};

export const useTeamActions = (): TeamActions =>
  useMemo<TeamActions>(() => {
    const store = () => useAppStore.getState();
    const done = async ({ row }: RowParams): Promise<boolean> => {
      const { workspaceId, channelId, threadTs, fetchedTs } = row;
      const result = await store().markTeamRow({
        workspaceId,
        channelId,
        threadTs,
        lastTs: fetchedTs,
        kind: 'done',
      });
      if (!result.isOk) {
        return false;
      }
      const press = result.value;
      store().undoable({
        message: 'Done.',
        undo: () => store().undoTeamMark({ workspaceId, press }),
      });
      return true;
    };
    const later = async ({ row }: RowParams): Promise<boolean> => {
      const { workspaceId, channelId, threadTs, fetchedTs } = row;
      const result = await store().markTeamRow({
        workspaceId,
        channelId,
        threadTs,
        lastTs: fetchedTs,
        kind: 'later',
        until: tomorrowAtNine({ now: Date.now() }),
      });
      if (!result.isOk) {
        return false;
      }
      const press = result.value;
      store().undoable({
        message: 'Back tomorrow at 9:00.',
        undo: () => store().undoTeamMark({ workspaceId, press }),
      });
      return true;
    };
    const follow = ({ row: { workspaceId, channelId } }: RowParams): Promise<void> =>
      followTeamChannel({ workspaceId, channelId });
    return { done, later, follow };
  }, []);
