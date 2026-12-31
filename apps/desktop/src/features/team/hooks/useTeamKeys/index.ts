import type { WorkspaceId } from '@goodboy/types';
import { useCallback } from 'react';
import { useListKeys } from '../../../../shared/hooks/useListKeys';
import type { TeamRow } from '../../rows/teamRowTypes';
import type { TeamBoard } from '../../view/teamBoardOf';
import type { TeamGroupKey } from '../../view/teamGroupTypes';
import { TEAM_ROWS_SHOWN } from '../../view/TEAM_ROWS_SHOWN';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
import type { TeamActions } from '../useTeamActions';
import { useOpenInSlack } from '../useOpenInSlack';
import type { TeamSelection } from '../useTeamSelection';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly board: TeamBoard | null;
  readonly selection: TeamSelection;
  readonly actions: TeamActions;
  readonly cursor: string | null;
  readonly onCursor: (key: string) => void;
  readonly onSearch: () => void;
};

type Reachable = {
  readonly row: TeamRow;
  readonly group: TeamGroupKey;
};

type PressParams = {
  readonly task: 'done' | 'later';
};

type BoardParams = {
  readonly board: TeamBoard | null;
};

type KeyParams = {
  readonly key: string | null;
};

const NO_THREAD = { channelId: '', threadTs: '' };

const onHomeOf = ({ board }: BoardParams): ReadonlyArray<Reachable> =>
  board === null
    ? []
    : [
        ...board.forYou.map((row): Reachable => ({ row, group: 'forYou' })),
        ...board.later.map((row): Reachable => ({ row, group: 'later' })),
        ...board.talks.slice(0, TEAM_ROWS_SHOWN).map((row): Reachable => ({ row, group: 'talks' })),
        ...board.busy.flatMap(({ rows }) =>
          rows
            .slice(0, TEAM_ROWS_SHOWN)
            .map((row): Reachable => ({ row, group: `channel:${row.channelId}` })),
        ),
      ];

export const useTeamKeys = ({
  workspaceId,
  board,
  selection,
  actions,
  cursor,
  onCursor,
  onSearch,
}: Params): void => {
  const { thread, group, listed, open, leave } = selection;
  const reachable: ReadonlyArray<Reachable> =
    group === null ? onHomeOf({ board }) : listed.map((row) => ({ row, group }));
  const openKey = thread === null ? null : teamRowKeyOf(thread);
  const selectedKey = openKey ?? cursor;
  const entryOf = useCallback(
    ({ key }: KeyParams) => reachable.find(({ row }) => teamRowKeyOf(row) === key),
    [reachable],
  );
  const selected = entryOf({ key: selectedKey });
  const target = thread ?? selected?.row ?? null;
  const reached = thread === null || group === null ? selected : { row: thread, group };
  const openInSlack = useOpenInSlack({ workspaceId, thread: target ?? NO_THREAD });

  const press = async ({ task }: PressParams): Promise<void> => {
    if (selected === undefined) {
      return;
    }
    const isDone = await actions[task]({ row: selected.row });
    if (isDone && thread !== null) {
      leave();
    }
  };

  const moveTo = useCallback(
    (key: string) => {
      const entry = entryOf({ key });
      onCursor(key);
      if (thread !== null && entry !== undefined) {
        open(entry);
      }
    },
    [entryOf, onCursor, open, thread],
  );
  const openAt = useCallback(
    (key: string) => {
      const entry = entryOf({ key });
      if (entry !== undefined) {
        open(entry);
      }
    },
    [entryOf, open],
  );

  useListKeys({
    keys: reachable.map(({ row }) => teamRowKeyOf(row)),
    selectedKey: selected === undefined ? null : selectedKey,
    onSelect: moveTo,
    onActivate: openAt,
    onDismiss: () => void press({ task: 'done' }),
    onLater: () => void press({ task: 'later' }),
    onReply: () => {
      if (selected !== undefined) {
        open({ ...selected, isReplying: true });
      }
    },
    onAsk: () => {
      if (reached !== undefined) {
        open({ ...reached, isAsking: true });
      }
    },
    onLook: () => {
      if (reached !== undefined) {
        open({ ...reached, isLooking: true });
      }
    },
    onOpenInTool: () => {
      if (target !== null) {
        void openInSlack();
      }
    },
    ...(thread === null && { onSearch }),
  });
};
