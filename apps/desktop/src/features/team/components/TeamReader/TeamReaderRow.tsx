import { InteractiveRow, StatusDot, appScrollIntoView } from '@goodboy/ui';
import { memo, useLayoutEffect, useRef } from 'react';
import { useAppStore } from '../../../../store';
import type { TeamRow } from '../../rows/teamRowTypes';
import { teamFaceOf } from '../../view/teamFaceOf';
import type { TeamGroupKey, TeamOpen } from '../../view/teamGroupTypes';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
import { teamRowLineOf } from '../../view/teamRowLineOf';
import { teamShownTsOf } from '../../view/teamShownTsOf';
import { teamSpotOf } from '../../view/teamSpotOf';
import { teamStateOf } from '../../view/teamStateOf';
import { teamWhenOf } from '../../view/teamWhenOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamAvatar } from '../TeamAvatar';
import { TeamRowMark } from '../TeamRowMark';
import { TeamStateChip } from '../TeamStateChip';

type Props = {
  readonly row: TeamRow;
  readonly group: TeamGroupKey;
  readonly heading: string | null;
  readonly isOpen: boolean;
  readonly isListShown: boolean;
  readonly words: TeamWords;
  readonly now: number;
  readonly onOpen: TeamOpen;
};

export const TeamReaderRow = memo(
  ({ row, group, heading, isOpen, isListShown, words, now, onOpen }: Props) => {
    const itemRef = useRef<HTMLLIElement>(null);
    useLayoutEffect(() => {
      if (isOpen && isListShown) {
        appScrollIntoView({ element: itemRef.current, block: 'nearest' });
      }
    }, [isOpen, isListShown]);
    const selfUserId = useAppStore(
      (state) => state.teamFeeds[row.workspaceId]?.person.userId ?? '',
    );
    const face = teamFaceOf({ person: row.person, words });
    const said = teamRowLineOf({ row, selfUserId, words });
    const isTalk = group === 'talks';
    const line = isTalk && row.isTitleMine ? `You: ${said}` : said;
    const name = isTalk ? teamSpotOf({ channelId: row.channelId, words }).name : face.name;
    const state = teamStateOf({ row, now });
    return (
      <li
        ref={itemRef}
        data-team-row={teamRowKeyOf(row)}
        className="flex min-w-0 scroll-my-8 flex-col"
      >
        <InteractiveRow
          label={`Open ${state === null ? name : `${name}, ${state.word}`}: ${line}`}
          isSelected={isOpen}
          onOpen={() => onOpen({ row, group })}
          className="flex h-14 min-w-0 items-center gap-tight px-default"
        >
          {row.isNew && !isOpen ? (
            <span className="absolute inset-y-0 left-1 flex items-center">
              <StatusDot tone="unread" size="sm" ariaLabel="New" />
            </span>
          ) : null}
          <TeamAvatar face={face} size="xl" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex h-5 min-w-0 items-center gap-tight">
              <span className="min-w-0 truncate text-ui text-foreground">{name}</span>
              <TeamStateChip state={state} />
            </span>
            <span className="flex h-5 min-w-0 items-center">
              <span className="min-w-0 truncate text-meta text-muted-foreground">{line}</span>
            </span>
          </span>
          <span className="flex h-10 shrink-0 flex-col items-end">
            <span className="flex h-5 items-center text-meta tabular-nums text-faint-foreground">
              {teamWhenOf({ ts: teamShownTsOf({ row, group }), now, heading })}
            </span>
            <span className="flex h-5 items-center">
              <TeamRowMark row={row} />
            </span>
          </span>
        </InteractiveRow>
      </li>
    );
  },
);
TeamReaderRow.displayName = 'TeamReaderRow';
