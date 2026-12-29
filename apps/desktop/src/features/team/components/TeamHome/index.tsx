import type { WorkspaceId } from '@goodboy/types';
import { useMemo, useRef } from 'react';
import type { TeamActions } from '../../hooks/useTeamActions';
import { useTeamFocus } from '../../hooks/useTeamFocus';
import { useTeamSteady } from '../../hooks/useTeamSteady';
import type { TeamBoard } from '../../view/teamBoardOf';
import type { TeamOpen } from '../../view/teamGroupTypes';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamChannels } from './TeamChannels';
import { TeamForYou } from './TeamForYou';
import { TeamLater } from './TeamLater';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly board: TeamBoard;
  readonly words: TeamWords | null;
  readonly now: number;
  readonly isOver: boolean;
  readonly isSearching: boolean;
  readonly cursor: string | null;
  readonly leftKey: string | null;
  readonly actions: TeamActions;
  readonly onOpen: TeamOpen;
};

export const TeamHome = ({
  workspaceId,
  board: arriving,
  words,
  now,
  isOver,
  isSearching,
  cursor,
  leftKey,
  actions,
  onOpen,
}: Props) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const { board, hold, release } = useTeamSteady({ board: arriving, contentRef });
  const rowKeys = useMemo(
    () => [...arriving.forYou, ...arriving.later].map((row) => teamRowKeyOf(row)),
    [arriving],
  );
  const { noteFocus } = useTeamFocus({ contentRef, rowKeys, leftKey });
  if (words === null) {
    return null;
  }
  return (
    <div
      ref={contentRef}
      onPointerEnter={hold}
      onPointerLeave={release}
      onFocus={noteFocus}
      className="flex min-w-0 flex-col gap-section"
    >
      <TeamForYou
        rows={board.forYou}
        words={words}
        now={now}
        isOver={isOver}
        isSearching={isSearching}
        cursor={cursor}
        actions={actions}
        onOpen={onOpen}
      />
      {board.later.length === 0 ? null : (
        <TeamLater
          rows={board.later}
          words={words}
          now={now}
          cursor={cursor}
          actions={actions}
          onOpen={onOpen}
        />
      )}
      <TeamChannels
        workspaceId={workspaceId}
        busy={board.busy}
        quiet={board.quiet}
        words={words}
        now={now}
        isOver={isOver}
        cursor={cursor}
        onOpen={onOpen}
      />
    </div>
  );
};
