import type { TeamThreadKey } from '@goodboy/types';
import { useCallback, useState } from 'react';
import type { TeamRow } from '../../rows/teamRowTypes';
import { teamGroupRowsOf } from '../../view/teamGroupRowsOf';
import type { TeamGroupKey, TeamOpen } from '../../view/teamGroupTypes';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';

type Params = {
  readonly rows: ReadonlyArray<TeamRow>;
  readonly asked: TeamThreadKey | null;
};

type Picked = TeamThreadKey & {
  readonly group: TeamGroupKey;
  readonly keys: ReadonlyArray<string>;
  readonly replyAsks: number;
};

type ListParams = {
  readonly rows: ReadonlyArray<TeamRow>;
  readonly picked: Picked;
};

export type TeamSelection = {
  readonly thread: TeamThreadKey | null;
  readonly group: TeamGroupKey | null;
  readonly listed: ReadonlyArray<TeamRow>;
  readonly replyAsks: number;
  readonly leftKey: string | null;
  readonly open: TeamOpen;
  readonly leave: () => void;
  readonly close: () => void;
};

type AskedParams = {
  readonly asked: TeamThreadKey | null;
};

const NO_ROWS: ReadonlyArray<TeamRow> = [];

const pickedOf = ({ asked }: AskedParams): Picked | null =>
  asked === null ? null : { ...asked, group: `channel:${asked.channelId}`, keys: [], replyAsks: 0 };

const readerRowsOf = ({ rows, picked }: ListParams): ReadonlyArray<TeamRow> => {
  const openKey = teamRowKeyOf(picked);
  const inGroup = teamGroupRowsOf({ rows, group: picked.group });
  const grouped = new Set(inGroup.map((row) => teamRowKeyOf(row)));
  const byKey = new Map(rows.map((row) => [teamRowKeyOf(row), row]));
  const kept = picked.keys.flatMap((key) => {
    const row = byKey.get(key);
    return row !== undefined && (grouped.has(key) || key === openKey) ? [row] : [];
  });
  return [...kept, ...inGroup.filter((row) => !picked.keys.includes(teamRowKeyOf(row)))];
};

export const useTeamSelection = ({ rows, asked }: Params): TeamSelection => {
  const [picked, setPicked] = useState(() => pickedOf({ asked }));
  const [answered, setAnswered] = useState(asked);
  const [leftKey, setLeftKey] = useState<string | null>(null);
  if (asked !== answered) {
    setAnswered(asked);
    if (asked !== null) {
      setPicked(pickedOf({ asked }));
    }
  }
  const listed = picked === null ? NO_ROWS : readerRowsOf({ rows, picked });

  const open = useCallback<TeamOpen>(
    ({ row: { channelId, threadTs }, group, isReplying = false }) =>
      setPicked((current) => {
        const inOrder =
          current?.group === group
            ? readerRowsOf({ rows, picked: current })
            : teamGroupRowsOf({ rows, group });
        const keys = inOrder.map((row) => teamRowKeyOf(row));
        const replyAsks = isReplying ? (current?.replyAsks ?? 0) + 1 : 0;
        return { channelId, threadTs, group, keys, replyAsks };
      }),
    [rows],
  );

  const leave = useCallback(() => {
    const keys = listed.map((row) => teamRowKeyOf(row));
    setPicked((current) => {
      if (current === null || picked === null || teamRowKeyOf(current) !== teamRowKeyOf(picked)) {
        return current;
      }
      const index = keys.indexOf(teamRowKeyOf(current));
      const next = listed[index + 1] ?? listed[index - 1];
      if (next === undefined) {
        return null;
      }
      const { channelId, threadTs } = next;
      return { ...current, channelId, threadTs, keys, replyAsks: 0 };
    });
  }, [picked, listed]);

  const openKey = picked === null ? null : teamRowKeyOf(picked);
  const close = useCallback(() => {
    setLeftKey(openKey);
    setPicked(null);
  }, [openKey]);

  return {
    thread: picked,
    group: picked?.group ?? null,
    listed,
    replyAsks: picked?.replyAsks ?? 0,
    leftKey,
    open,
    leave,
    close,
  };
};
