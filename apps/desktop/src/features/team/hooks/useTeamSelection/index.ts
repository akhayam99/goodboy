import type { TeamThreadKey } from '@goodboy/types';
import { useCallback, useState } from 'react';
import type { TeamRow } from '../../rows/teamRowTypes';
import type { TeamGroupKey, TeamOpen } from '../../view/teamGroupTypes';
import { teamListOf } from '../../view/teamListOf';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';

type Params = {
  readonly rows: ReadonlyArray<TeamRow>;
  readonly asked: TeamThreadKey | null;
};

type Picked = TeamThreadKey & {
  readonly group: TeamGroupKey;
  readonly heldTs: ReadonlyMap<string, string>;
  readonly replyAsks: number;
  readonly askAsks: number;
  readonly lookAsks: number;
};

export type TeamSelection = {
  readonly thread: TeamThreadKey | null;
  readonly group: TeamGroupKey | null;
  readonly listed: ReadonlyArray<TeamRow>;
  readonly heldTs: ReadonlyMap<string, string>;
  readonly replyAsks: number;
  readonly askAsks: number;
  readonly lookAsks: number;
  readonly leftKey: string | null;
  readonly open: TeamOpen;
  readonly leave: () => void;
  readonly close: () => void;
};

type AskedParams = {
  readonly asked: TeamThreadKey | null;
};

const NO_ROWS: ReadonlyArray<TeamRow> = [];
const NOTHING_HELD: ReadonlyMap<string, string> = new Map();

const pickedOf = ({ asked }: AskedParams): Picked | null =>
  asked === null
    ? null
    : {
        ...asked,
        group: `channel:${asked.channelId}`,
        heldTs: NOTHING_HELD,
        replyAsks: 0,
        askAsks: 0,
        lookAsks: 0,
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
  const heldTs = picked?.heldTs ?? NOTHING_HELD;
  const openKey = picked === null ? null : teamRowKeyOf(picked);
  const listed =
    picked === null || openKey === null
      ? NO_ROWS
      : teamListOf({ rows, group: picked.group, openKey, heldTs });
  const arrived = listed.filter((row) => !heldTs.has(teamRowKeyOf(row)));
  if (asked === answered && picked !== null && arrived.length > 0) {
    const added = arrived.map((row) => [teamRowKeyOf(row), row.lastTs] as const);
    setPicked({
      ...picked,
      heldTs: new Map(picked.group === 'forYou' ? [...added, ...heldTs] : [...heldTs, ...added]),
    });
  }

  const open = useCallback<TeamOpen>(
    ({
      row: { channelId, threadTs },
      group,
      isReplying = false,
      isAsking = false,
      isLooking = false,
    }) =>
      setPicked((current) => ({
        channelId,
        threadTs,
        group,
        heldTs: current?.group === group ? current.heldTs : NOTHING_HELD,
        replyAsks: isReplying ? (current?.replyAsks ?? 0) + 1 : 0,
        askAsks: isAsking ? (current?.askAsks ?? 0) + 1 : 0,
        lookAsks: isLooking ? (current?.lookAsks ?? 0) + 1 : 0,
      })),
    [],
  );

  const leave = useCallback(() => {
    const index = listed.findIndex((row) => teamRowKeyOf(row) === openKey);
    const next = listed[index + 1] ?? listed[index - 1];
    setPicked((current) => {
      if (current === null || teamRowKeyOf(current) !== openKey) {
        return current;
      }
      if (next === undefined) {
        return null;
      }
      const { channelId, threadTs } = next;
      return { ...current, channelId, threadTs, replyAsks: 0, askAsks: 0, lookAsks: 0 };
    });
  }, [listed, openKey]);

  const close = useCallback(() => {
    setLeftKey(openKey);
    setPicked(null);
  }, [openKey]);

  return {
    thread: picked,
    group: picked?.group ?? null,
    listed,
    heldTs,
    replyAsks: picked?.replyAsks ?? 0,
    askAsks: picked?.askAsks ?? 0,
    lookAsks: picked?.lookAsks ?? 0,
    leftKey,
    open,
    leave,
    close,
  };
};
